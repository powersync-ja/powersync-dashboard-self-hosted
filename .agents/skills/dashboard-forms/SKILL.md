---
name: dashboard-forms
description: Form standards for the PowerSync Dashboard — the required shadcn Field anatomy (Field, FieldLabel, FieldDescription, FieldError), FieldSet/FieldGroup grouping, field orientation, validation and ARIA error states, and the TanStack Form conventions for non-persistent dirty state and clearing onBlur errors on change. Use when building or changing a form, a form field, or form validation in apps/web, apps/self-hosted or packages/instance, or when a task mentions Field, FieldSet, FieldError, useForm, or form.Field.
---

# PowerSync Dashboard forms

## Anatomy

Every form field is composed from the `Field` family, imported from `@powersync-dashboard/ui`:

```tsx
<Field>
    <FieldLabel htmlFor="input-id">Label</FieldLabel>
    {/* Input, Select, Switch, etc. */}
    <FieldDescription>Optional helper text.</FieldDescription>
    <FieldError>Validation message.</FieldError>
</Field>
```

- `Field` is the core wrapper for a single field, and outputs `role="group"` so nested controls inherit their labeling.
- `FieldContent` is a flex column that groups label and description. Not required if you have no description.
- Wrap related fields with `FieldGroup`, and use `FieldSet` with `FieldLegend` for semantic grouping.
- `FieldSeparator` divides groups within a `FieldGroup`. Use it sparingly, so screen readers meet clear section boundaries.

A hand-rolled `<div className="space-y-2">` wrapping a bare `Label` and `Input` is not an accepted substitute — it loses the labeling and error wiring the `Field` family provides.

## Composing controls

A `Select` nests inside `Field` in place of the input:

```tsx
<Field>
  <FieldLabel>Department</FieldLabel>
  <Select>
    <SelectTrigger>
      <SelectValue placeholder="Choose department" />
    </SelectTrigger>
    <SelectContent>
      <SelectItem value="engineering">Engineering</SelectItem>
      <SelectItem value="design">Design</SelectItem>
    </SelectContent>
  </Select>
  <FieldDescription>Select your department or area of work.</FieldDescription>
</Field>
```

`FieldSet` carries a legend and its own description, and plain grid wrappers put fields side by side:

```tsx
<FieldSet>
  <FieldLegend>Address Information</FieldLegend>
  <FieldDescription>We need your address to deliver your order.</FieldDescription>
  <FieldGroup>
    <Field>
      <FieldLabel htmlFor="street">Street Address</FieldLabel>
      <Input id="street" type="text" />
    </Field>
    <div className="grid grid-cols-2 gap-4">
      <Field>
        <FieldLabel htmlFor="city">City</FieldLabel>
        <Input id="city" type="text" />
      </Field>
      <Field>
        <FieldLabel htmlFor="zip">Postal Code</FieldLabel>
        <Input id="zip" type="text" />
      </Field>
    </div>
  </FieldGroup>
</FieldSet>
```

Checkboxes and switches go horizontal, in a group marked as such, with an unemphasised label:

```tsx
<FieldGroup data-slot="checkbox-group">
  <Field orientation="horizontal">
    <Checkbox id="push-tasks" />
    <FieldLabel htmlFor="push-tasks" className="font-normal">
      Push notifications
    </FieldLabel>
  </Field>
</FieldGroup>
```

Give a full-width `Textarea` its own single-column row rather than sharing a grid track.

## Orientation

- Vertical fields: default orientation stacks label, control, and helper text — ideal for mobile-first layouts.
- Horizontal fields: set `orientation="horizontal"` on `Field` to align the label and control side-by-side. Pair with `FieldContent` to keep descriptions aligned.
- Responsive fields: set `orientation="responsive"` for automatic column layouts inside container-aware parents. Apply `@container/field-group` classes on `FieldGroup` to switch orientations at specific breakpoints.

## Validation and errors

- Add `data-invalid` to `Field` to switch the entire block into an error state.
- Add `aria-invalid` on the input itself for assistive technologies.
- Render `FieldError` immediately after the control or inside `FieldContent` to keep error messages aligned with the field.

```tsx
<Field data-invalid>
  <FieldLabel htmlFor="email">Email</FieldLabel>
  <Input id="email" type="email" aria-invalid />
  <FieldError>Enter a valid email address.</FieldError>
</Field>
```

`FieldError` sets `role="alert"` itself and de-duplicates an `errors` array, so pass the field's errors straight through:

```tsx
<FieldError errors={field.state.meta.errors} />
```

What you still supply per field: the `htmlFor`/`id` pair between label and input, `aria-invalid` when invalid, and `aria-required` when required.

### Validation timing

- **On blur** for individual field validation
- **On submit** for complete form validation
- **Real-time** for complex fields (URI parsing, etc.)

### Non-persistent `dirty` state

TanStack Form reports `isDirty` once a field is changed, even if reverted to the default value, referred to as persistent `dirty`. In the PowerSync Dashboard forms, we want non-persistent `dirty` behavior, so when checking if a form is dirty, use

```tsx
const { isDefaultValue } = field.state.meta

// non-persistent dirty check
const nonPersistentIsDirty = !isDefaultValue
```

### Clear onBlur errors onChange

TanStack Form does not automatically clear `onBlur` validation errors when the user starts typing again. To provide a good UX — validate on blur, but dismiss the error as soon as the user edits the field — use the following `onChange` validator pattern:

```tsx
<form.Field
  name="email"
  validators={{
    onBlur: emailFieldSchema,
    onChange: ({ fieldApi }) => {
      fieldApi.setErrorMap({ onBlur: undefined });
      return undefined;
    }
  }}>
  {(field) => (
    // ...
  )}
</form.Field>
```

- The `onBlur` validator runs the Zod schema when the user leaves the field.
- The `onChange` validator clears the `onBlur` error entry so the error disappears as soon as the value changes.
- Return `undefined` from `onChange` to avoid adding a new error.
- Clear the error with `setErrorMap`, never by mutating `fieldApi.state.meta` directly. A direct mutation bypasses the form store, so `errors` and `isValid` stay stale until the next change — a single change such as a paste leaves the error showing and the submit button disabled.

## Testing

Cover validation logic, the submission flow, and keyboard navigation, rendering through the test helpers in the workspace's `tests/lib/`. Where the `dashboard-unit-tests` skill is installed, it covers the `apps/web` harness.