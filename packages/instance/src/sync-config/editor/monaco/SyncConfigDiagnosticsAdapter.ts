import type * as _monaco from 'monaco-editor';
import type { editor, IDisposable, Uri } from 'monaco-editor';
import type { SyncConfigContextProvider } from './SyncConfigContextProvider';
import { SourceError, SourceErrorType } from './SourceError';
import { isSyncConfigModel } from './sync-config-model';
import { SqlSyncRules, StaticSchema, type SyncRulesOptions } from '@powersync/service-sync-rules';

export class SyncConfigDiagnosticsAdapter {
  private _disposables: IDisposable[] = [];
  private _listener: { [uri: string]: IDisposable } = Object.create(null);
  private ownerId = 'powersync_sync_config';

  constructor(
    private contextProvider: SyncConfigContextProvider,
    private monaco: typeof _monaco
  ) {
    this.onModelAdd = this.onModelAdd.bind(this);
    this.onModelRemoved = this.onModelRemoved.bind(this);
    this.recomputeDiagnostics = this.recomputeDiagnostics.bind(this);

    this._disposables.push(this.monaco.editor.onDidCreateModel(this.onModelAdd));
    this._disposables.push(this.monaco.editor.onWillDisposeModel(this.onModelRemoved));
    this._disposables.push(
      this.monaco.editor.onDidChangeModelLanguage((event) => {
        this.onModelRemoved(event.model);
        this.onModelAdd(event.model);
      })
    );
    this._disposables.push({
      dispose: () => {
        for (const model of monaco.editor.getModels()) {
          this.onModelRemoved(model);
        }
      }
    });

    const disposeContextListener = contextProvider.registerListener({
      schemaUpdated: () => {
        this.recomputeDiagnostics();
      },
      connectionsUpdated: () => {
        this.recomputeDiagnostics();
      }
    });

    this._disposables.push({
      dispose: disposeContextListener
    });

    monaco.editor.getModels().forEach(this.onModelAdd);
  }

  private onModelRemoved(model: editor.IModel) {
    this.monaco.editor.setModelMarkers(model, this.ownerId, []);
    const key = model.uri.toString();
    if (this._listener[key]) {
      this._listener[key].dispose();
      delete this._listener[key];
    }
  }

  private onModelAdd(model: editor.IModel) {
    if (model.getLanguageId() !== 'yaml' || !isSyncConfigModel(model.uri)) {
      return;
    }

    let handle: ReturnType<typeof setTimeout> | undefined;
    const changeSubscription = model.onDidChangeContent(() => {
      clearTimeout(handle);
      handle = setTimeout(() => this._doValidate(model.uri), 500);
    });

    this._listener[model.uri.toString()] = {
      dispose() {
        changeSubscription.dispose();
        clearTimeout(handle);
      }
    };

    this._doValidate(model.uri);
  }

  public recomputeDiagnostics() {
    // redo diagnostics when options change
    for (const model of this.monaco.editor.getModels()) {
      this.onModelRemoved(model);
      this.onModelAdd(model);
    }
  }

  private async setModelErrors(model: editor.IModel, errors: SourceError[]) {
    const markers: editor.IMarkerData[] = errors.map((error) => error.getMonacoMarker());
    this.monaco.editor.setModelMarkers(model, this.ownerId, markers);
  }

  private async _doValidate(resource: Uri): Promise<void> {
    const model = this.monaco.editor.getModel(resource);
    if (model == null) {
      return;
    }

    const text = model.getValue();
    if (text == '') {
      // This happens when the file isn't loaded yet - typically when just opening the file.
      // We can't currently distinguish between "not loaded" and "empty", but assuming the "not loaded"
      // case is more common.
      return;
    }

    const schema = this.contextProvider.getSchema();
    const defaultSchema = schema?.defaultSchema ?? 'public';
    const staticSchema = schema ? new StaticSchema(schema.connections) : undefined;
    const errors = this.getErrors(text, {
      model,
      defaultSchema,
      schema: staticSchema,
      connections: this.contextProvider.getConnections()
    });

    await this.setModelErrors(model, errors);
  }

  getErrors(
    text: string,
    options: {
      model: editor.ITextModel;
    } & SyncRulesOptions
  ): SourceError[] {
    const { model, schema, defaultSchema, connections } = options;
    const errors = SqlSyncRules.validate(text, { schema, defaultSchema, connections });
    return errors.map((e) => {
      const start = model.getPositionAt(e.location.start);
      const end = model.getPositionAt(e.location.end);
      return new SourceError({
        message: e.message,
        type: e.type == 'warning' ? SourceErrorType.Warning : SourceErrorType.Error,
        path: 'powersync/sync_config.yaml',
        startLineNumber: start.lineNumber,
        startColumn: start.column,
        endLineNumber: end.lineNumber,
        endColumn: end.column
      });
    });
  }

  public dispose(): void {
    this._disposables.forEach((d) => d && d.dispose());
    this._disposables = [];
  }
}
