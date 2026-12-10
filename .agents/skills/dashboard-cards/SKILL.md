---
name: dashboard-cards
description: Card standards for the PowerSync Dashboard — when to wrap content in a Card, the slot anatomy (CardHeader, CardTitle, CardDescription, CardAction, CardContent, CardFooter), and the density prop (default, compact, flush) that sets a card's spacing in one place instead of per-slot padding overrides. Use when adding or changing a Card in apps/web, apps/self-hosted or packages/instance, when a card's padding looks off next to its neighbours, or when a task mentions Card, CardContent, CardHeader or density.
---

# PowerSync Dashboard cards

Cards come from `@powersync-dashboard/ui`. Use one to group related pieces of information, or to make one item in a list a distinct object. Do not wrap a whole page or a lone paragraph in a card.

## Anatomy

```tsx
<Card>
  <CardHeader>
    <CardTitle>Billing Information</CardTitle>
    <CardDescription>Invoices are sent to this contact.</CardDescription>
    <CardAction>
      <Button variant="outline" size="sm">
        Edit
      </Button>
    </CardAction>
  </CardHeader>
  <CardContent>{/* the section */}</CardContent>
  <CardFooter>{/* its actions */}</CardFooter>
</Card>
```

- `CardContent` holds the section and `CardFooter` holds its actions.
- Only use `CardHeader`/`CardTitle` when the surrounding content (page title, section title) does not already describe the card. When several cards stand for distinct groups, such as settings groups, give each one a title.
- `CardAction` sits in the header's top-right corner and is the place for a card-level button.

## Density

`Card` takes a `density` prop. It sets the vertical padding, the gap between slots, and one CSS variable (`--card-px`) for the horizontal padding, which `CardHeader`, `CardContent` and `CardFooter` all read. Pick the density by what the card is. Never hand-write `py-*` or `px-*` on the card or its slots to get the same effect; two cards of the same kind on different pages end up with different insets that way.

| density   | Use for                                               | Spacing                              |
| --------- | ----------------------------------------------------- | ------------------------------------ |
| `default` | A card that holds a section of content                | 24px around, 24px between slots      |
| `compact` | A row repeated in a list                              | 16px around, 8px between slots       |
| `flush`   | A frame around content that brings its own padding    | none                                 |

A section card, which is the default:

```tsx
<Card>
  <CardHeader>
    <CardTitle>Instance Settings</CardTitle>
  </CardHeader>
  <CardContent className="space-y-4">{/* form fields */}</CardContent>
  <CardFooter>
    <Button type="submit">Save</Button>
  </CardFooter>
</Card>
```

A list row, like the deployment and issue cards on the Health page:

```tsx
<Card density="compact">
  <CardContent className="flex flex-col gap-0.5">{/* one deployment */}</CardContent>
</Card>
```

A row with a title and an action, like the database connection card:

```tsx
<Card density="compact">
  <CardHeader className="flex flex-row items-center justify-between gap-4">
    <span className="truncate">{label}</span>
    <CardAction>
      <Button variant="outline" size="sm" onClick={onEdit}>
        Edit
      </Button>
    </CardAction>
  </CardHeader>
</Card>
```

A bare frame, like the empty state on the Projects page:

```tsx
<Card density="flush">
  <EmptyProjectsState onCreateProject={handleCreateProject} />
</Card>
```

### Overriding one slot

The horizontal padding lives on a variable, so an ordinary utility on a slot still wins when one slot needs something else:

```tsx
<Card density="flush">
  <CardContent className="p-5">{/* content that needs its own inset */}</CardContent>
</Card>
```

Do this only when one slot is the exception. If every slot needs the override, the card wants a different density.

`CardContent` has no vertical padding of its own, so `pt-0` on it does nothing; leave it off.
