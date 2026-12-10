---
name: dashboard-code-style
description: Component conventions for the PowerSync Dashboard — boolean naming (is/has/can/should) and derived state, when to split a component, hook and event-handler naming, where to memoize given the React Compiler, and zod validation in place of type casting. Use when writing or reviewing a component, a custom hook, or TypeScript types in apps/web, apps/self-hosted or packages/instance.
---

# PowerSync Dashboard component conventions

## General style requirements

- Use hyphens instead of underscores (e.g. `my-flag` instead of `my_flag`).
- When importing within the same package, check the `tsconfig.json` for any path aliases, otherwise use relative paths.

## Boolean handling

Name booleans by their prefix:

- `is` for state/identity: `isLoading`, `isPaused`, `isNewRecord`, `isError`
- `has` for possession: `hasPermission`, `hasShownModal`, `hasData`
- `can` for capability/permission: `canUpdateColumns`, `canDelete`, `canEdit`
- `should` for conditional behavior: `shouldFetch`, `shouldRender`, `shouldValidate`

Give every multi-condition expression a name rather than inlining it, so the JSX reads as the intent:

```tsx
const canShowAddButton = !isSchemaLocked && isTableEntity && canUpdateColumns && !isLoading

{canShowAddButton && <Button onClick={onAddColumn}>New column</Button>}
```

Derive a boolean from existing state (`const isFormValid = name.length > 0 && email.includes('@')`) instead of holding it in `useState` and syncing it in an effect.

## Component structure

Components should stay under 200-300 lines. Split when you see multiple distinct UI sections, complex conditional rendering, several `useState` calls for unrelated state, or a component you cannot follow at a glance.

Place sub-components in the same directory as their parent. Import them directly — no barrel files (files that only re-export other files).

When the same JSX block appears twice with only its content differing, extract it into a local component so the shared `className` lives in one place.

For components consuming a query, render `isPending`, `isError` and `isSuccess` as mutually exclusive branches, with a skeleton from `@powersync-dashboard/ui` shaped like the content while pending. Where the `dashboard-queries` skill is installed, it has the full pattern.

## State management

Start with local state and lift it up only when another component needs it.

Group related fields into a form rather than parallel `useState` calls — see the `dashboard-forms` skill for the TanStack Form conventions.

## Custom hooks

Return an object, not an array, so the hook gains fields without breaking callers:

```tsx
const useToggle = (initial = false) => {
  const [value, setValue] = useState(initial)
  return {
    value,
    toggle: () => setValue((v) => !v),
    setTrue: () => setValue(true),
    setFalse: () => setValue(false),
  }
}
```

## Event handlers

Use the `on` prefix for props the component accepts and the `handle` prefix for handlers it defines internally:

```tsx
interface Props {
  onClose: () => void
  onSave: (data: Data) => void
}

const Component = ({ onClose, onSave }: Props) => {
  const handleSubmit = () => onSave(data)
  const handleCancel = () => onClose()
}
```

## Conditional rendering

- `&&` for show/hide, a ternary for a binary choice.
- Three or more branches: early returns, or a small component that returns per case. Keep ternaries unnested.

## Performance

We trust the React Compiler, so reach for `useMemo`/`useCallback` only when:

- You have measured a performance problem
- The computation is genuinely expensive
- The value is passed to memoized children

## TypeScript

Declare an explicit props interface per component (`interface UserCardProps { ... }`).

Model mutually exclusive states as a discriminated union rather than independent booleans:

```tsx
type AsyncState<T> =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'success'; data: T }
  | { status: 'error'; error: Error }
```

Validate values of unknown shape with a zod schema, which gives you the type and a runtime guarantee together. Type assertions (`as User`, `as any`) claim a shape without checking it, so treat them as unavailable:

```tsx
const userSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.email(),
})

const user = userSchema.parse(apiResponse)

// When the failure is recoverable:
const result = userSchema.safeParse(apiResponse)
if (!result.success) {
  // handle validation errors
}
```

In a route's `validateSearch` schema, give every search param both `.default(x)` and `.catch(x)` — `.default()` covers the param being absent, `.catch()` covers it being present but malformed, and a URL is a raw text input where both happen. TanStack Router's own docs present these as an either/or; we pair them so a hand-edited URL never breaks the page:

```ts
const logsSearchSchema = z.object({
  logType: z.enum(['service', 'replicator']).default('service').catch('service'),
  tail: z.boolean().default(false).catch(false),
})
```