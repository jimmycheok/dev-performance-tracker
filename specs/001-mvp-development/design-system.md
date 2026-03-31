# Design System: Developer Performance Tracker — MVP (Phase 1)

**Feature Branch**: `001-mvp-development`
**Created**: 2026-03-31
**Status**: Draft
**Industry/Domain**: Internal Developer Tooling / Project Management
**Application Type**: Internal Tool — Tier 3
**Design Tier**: 3 (Internal Tools & Developer Apps)
**Component Library**: shadcn/ui (minimal config) + Radix UI primitives
**Reasoning**: DPT is an internal-only tool used by technical staff (developers, project leads, CTO). Users prioritise speed, information density, and efficiency over visual flair. Dark mode is the cultural default for developer tools. shadcn/ui with Tailwind CSS is the confirmed stack — components live in the codebase for full control, and Tailwind utilities enable rapid iteration. The CTO Dashboard module receives elevated Tier 1 visual treatment (richer chart themes, gradient metric cards) as a deliberate exception to the base Tier 3 style.

---

## Brand & Visual Identity

### Color Palette

Dark mode is the **primary and only mode for MVP**. All color tokens below are defined in dark-mode context. CSS variables are set on `:root` and overridden in `[data-theme="dark"]` if a light toggle is added post-MVP.

| Role | Name | Hex | CSS Variable | Usage |
|------|------|-----|--------------|-------|
| Primary | Blue 600 | `#2563EB` | `--color-primary` | Primary actions, active links, focus rings |
| Primary Hover | Blue 500 | `#3B82F6` | `--color-primary-hover` | Hover state on primary buttons and links |
| Primary Muted | Blue 500/20 | `rgba(59,130,246,0.20)` | `--color-primary-muted` | Selected row highlight, badge backgrounds |
| Accent | Blue 400 | `#60A5FA` | `--color-accent` | Active timer indicator, inline highlights |
| App Background | Zinc 950 | `#09090B` | `--color-bg-app` | Main page background |
| Surface | Zinc 900 | `#18181B` | `--color-bg-surface` | Cards, panels, sidebar content areas |
| Surface Raised | Zinc 800 | `#27272A` | `--color-bg-raised` | Dropdowns, tooltips, popovers, hover rows |
| Surface Subtle | Zinc 950 | `#09090B` | `--color-bg-subtle` | Navigation rail, page chrome |
| Border | Zinc 800 | `#27272A` | `--color-border` | Default borders, dividers |
| Border Muted | Zinc 700 | `#3F3F46` | `--color-border-muted` | Input fields, card edges on hover |
| Text Primary | Zinc 50 | `#FAFAFA` | `--color-text-primary` | Headings, labels, key data |
| Text Body | Zinc 200 | `#E4E4E7` | `--color-text-body` | Body copy, descriptions |
| Text Muted | Zinc 400 | `#A1A1AA` | `--color-text-muted` | Timestamps, secondary metadata |
| Text Disabled | Zinc 600 | `#52525B` | `--color-text-disabled` | Disabled inputs and actions |
| Success | Emerald 400 | `#34D399` | `--color-success` | Done status, success toasts, positive indicators |
| Success Muted | Emerald 500/20 | `rgba(16,185,129,0.20)` | `--color-success-muted` | Done column background tint |
| Warning | Amber 400 | `#FBBF24` | `--color-warning` | In Review status, caution indicators |
| Warning Muted | Amber 500/20 | `rgba(245,158,11,0.20)` | `--color-warning-muted` | In Review column background tint |
| Error | Red 400 | `#F87171` | `--color-error` | Validation errors, destructive actions |
| Error Muted | Red 500/20 | `rgba(239,68,68,0.20)` | `--color-error-muted` | Error alert backgrounds |
| Info | Sky 400 | `#38BDF8` | `--color-info` | Informational states, In Progress tint |
| Info Muted | Sky 500/20 | `rgba(14,165,233,0.20)` | `--color-info-muted` | In Progress column background tint |

#### Worth Badge Colors

| Worth | Background | Text | Border |
|-------|-----------|------|--------|
| HIGH | `rgba(239,68,68,0.15)` | `#F87171` | `rgba(239,68,68,0.30)` |
| MEDIUM | `rgba(245,158,11,0.15)` | `#FBBF24` | `rgba(245,158,11,0.30)` |
| LOW | `rgba(82,82,91,0.30)` | `#A1A1AA` | `rgba(63,63,70,0.50)` |

#### Priority Colors

| Priority | Dot / Icon | Text |
|----------|-----------|------|
| CRITICAL | `#F87171` (Red 400) | `#F87171` |
| HIGH | `#FB923C` (Orange 400) | `#FB923C` |
| MEDIUM | `#60A5FA` (Blue 400) | `#60A5FA` |
| LOW | `#A1A1AA` (Zinc 400) | `#A1A1AA` |

#### Kanban Column Status Colors

| Column | Header Accent | Card Border on Hover |
|--------|--------------|---------------------|
| Backlog | Zinc 600 `#52525B` | Zinc 600 |
| In Progress | Blue 500 `#3B82F6` | Blue 500/50 |
| In Review | Amber 400 `#FBBF24` | Amber 400/50 |
| Done | Emerald 400 `#34D399` | Emerald 400/50 |

#### CTO Dashboard Elevated Palette (Tier 1 Exception)

Chart series colors for the CTO Dashboard module only. These should not be used elsewhere.

| Series | Color | Hex |
|--------|-------|-----|
| Series 1 | Blue | `#3B82F6` |
| Series 2 | Indigo | `#6366F1` |
| Series 3 | Violet | `#8B5CF6` |
| Series 4 | Emerald | `#10B981` |
| Series 5 | Amber | `#F59E0B` |
| Metric Card Gradient | Blue→Indigo | `from-blue-600/20 to-indigo-600/10` |

---

### Typography

**Font Loading Strategy**: Google Fonts via `<link>` with `font-display: swap`. Inter variable font for weight flexibility. JetBrains Mono for all numeric, code, and timer values.

```html
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
```

| Role | Font Family | Weight | Size | Line Height | Letter Spacing | Usage |
|------|-------------|--------|------|-------------|----------------|-------|
| Heading 1 | Inter | 700 | 1.875rem / 30px | 1.2 | -0.025em | Page titles |
| Heading 2 | Inter | 600 | 1.5rem / 24px | 1.25 | -0.02em | Section headings |
| Heading 3 | Inter | 600 | 1.25rem / 20px | 1.3 | -0.015em | Card headings, dialog titles |
| Heading 4 | Inter | 600 | 1rem / 16px | 1.35 | -0.01em | Sub-section labels |
| Body | Inter | 400 | 0.875rem / 14px | 1.5 | 0 | Default body text (compact for density) |
| Body Medium | Inter | 500 | 0.875rem / 14px | 1.5 | 0 | Emphasized body, nav items |
| Body Small | Inter | 400 | 0.8125rem / 13px | 1.45 | 0.01em | Secondary metadata, helper text |
| Caption | Inter | 400 | 0.75rem / 12px | 1.4 | 0.02em | Timestamps, labels, badges |
| Caption Medium | Inter | 500 | 0.75rem / 12px | 1.4 | 0.02em | Column headers, category labels |
| Button | Inter | 500 | 0.875rem / 14px | 1 | 0.01em | All button text |
| Code / Mono | JetBrains Mono | 400 | 0.8125rem / 13px | 1.5 | 0 | Timer display, code blocks, IDs |
| Numeric | JetBrains Mono | 500 | 0.875rem / 14px | 1.5 | 0 | Hours, durations, financial values |

**Note**: Body text is intentionally set to 14px (not 16px) to maximize information density for power users. This is appropriate for Tier 3 internal tools where users are comfortable with compact interfaces.

---

### Iconography

- **Icon Library**: Lucide React (version-locked with codebase)
- **Default Size**: 16px for inline / body context; 20px for navigation and standalone icons
- **Stroke Width**: 1.5px (Lucide default — do not change globally)
- **Style**: Outlined only — no filled icons in main UI (filled variant permitted only for active states)
- **Active State**: Filled variant or `color: var(--color-accent)` on active nav items
- **Status Icons**: Use alongside color — never rely on color alone for status communication

---

## UI Style & Visual Language

### Design Style

**Primary Style**: Functional Minimal — clean surfaces, subtle borders, no decorative elements. Inspired by Linear.app's dark interface: clarity, density, and speed.

**Style Characteristics**:
- **Border Radius**: 6px for cards and panels; 6px for inputs and selects; 4px for badges and tags; 9999px (full) for avatars and circular indicators
- **Shadow System**: Minimal — used only for floating elements (dropdowns, modals)
  - `shadow-sm`: `0 1px 2px rgba(0,0,0,0.3)` — card default
  - `shadow-md`: `0 4px 6px rgba(0,0,0,0.4)` — dropdown, popover
  - `shadow-lg`: `0 10px 20px rgba(0,0,0,0.5)` — modal overlay
- **Border Style**: `1px solid var(--color-border)` as the primary depth separator; shadows used sparingly for floating layers only
- **Background Approach**: Solid surfaces — zinc-950 (app bg) → zinc-900 (surface) → zinc-800 (raised). No gradients on main surfaces except CTO Dashboard metric cards.
- **Depth Strategy**: Layered surface backgrounds + border contrast. No heavy shadows in main UI.

---

### Spacing System

Base unit: **4px**. Tailwind's default spacing scale maps directly — use Tailwind classes rather than raw CSS variables.

| Token | Value | Tailwind | Usage |
|-------|-------|----------|-------|
| `space-1` | 4px | `p-1`, `gap-1` | Tight inline spacing (icon + label gap) |
| `space-2` | 8px | `p-2`, `gap-2` | Related element gaps, badge padding |
| `space-3` | 12px | `p-3`, `gap-3` | Form field gaps, compact card padding |
| `space-4` | 16px | `p-4`, `gap-4` | Default card padding, component internal padding |
| `space-5` | 20px | `p-5`, `gap-5` | Section-level spacing within panels |
| `space-6` | 24px | `p-6`, `gap-6` | Content area horizontal padding |
| `space-8` | 32px | `p-8`, `gap-8` | Major section separation |
| `space-12` | 48px | `p-12` | Empty state vertical padding |

---

### Animation & Transitions

Tier 3 uses **light** animation — functional feedback only, no decorative motion.

- **Micro transitions** (hover/focus state changes): `150ms ease-in-out`
- **Component enter/exit** (dropdown, popover, tooltip): `150ms ease-out` enter / `100ms ease-in` exit
- **Modal/drawer**: `200ms ease-out` enter / `150ms ease-in` exit
- **Toast notification**: Slide-in 200ms ease-out; auto-dismiss at 5 seconds
- **Skeleton shimmer**: `1.5s linear infinite` — subtle pulse, not shimmer, to reduce visual noise
- **Hover transitions**: `color 150ms, background-color 150ms, border-color 150ms`
- **Easing curve**: `cubic-bezier(0.4, 0, 0.2, 1)` (Tailwind's `ease-in-out`) for all standard transitions
- **Reduced Motion**: All animations MUST be wrapped in `@media (prefers-reduced-motion: reduce)` — reduce to instant state change with no motion

---

## Component Patterns

### Buttons

| Variant | Background | Text | Border | Hover | Active | Focus Ring |
|---------|-----------|------|--------|-------|--------|------------|
| Primary | `bg-blue-600` | `text-white` | none | `bg-blue-500` | `bg-blue-700` | `ring-2 ring-blue-500 ring-offset-2 ring-offset-zinc-900` |
| Secondary | `bg-zinc-800` | `text-zinc-100` | `border border-zinc-700` | `bg-zinc-700` | `bg-zinc-600` | `ring-2 ring-zinc-500 ring-offset-2 ring-offset-zinc-900` |
| Ghost | `transparent` | `text-zinc-300` | none | `bg-zinc-800 text-zinc-100` | `bg-zinc-700` | `ring-2 ring-zinc-500 ring-offset-2 ring-offset-zinc-900` |
| Danger | `bg-red-600` | `text-white` | none | `bg-red-500` | `bg-red-700` | `ring-2 ring-red-500 ring-offset-2 ring-offset-zinc-900` |
| Danger Ghost | `transparent` | `text-red-400` | none | `bg-red-500/10 text-red-400` | `bg-red-500/20` | `ring-2 ring-red-500 ring-offset-2 ring-offset-zinc-900` |

**Button Sizes**:
- `sm`: height 28px, `px-3 py-1 text-xs rounded`
- `md` (default): height 36px, `px-4 py-2 text-sm rounded-md`
- `lg`: height 40px, `px-5 py-2.5 text-sm rounded-md`
- Icon button: height = width = size, `p-2 rounded-md`

**Button States**: default → hover → active → focus (ring) → disabled (`opacity-40 cursor-not-allowed pointer-events-none`) → loading (spinner replaces icon, text remains, button disabled)

---

### Form Elements

- **Input Height**: 36px default (compact for internal tool)
- **Input Style**: `bg-zinc-900 border border-zinc-700 rounded-md text-zinc-100 placeholder:text-zinc-500 px-3 py-2 text-sm`
- **Focus Style**: `focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500`
- **Error Style**: `border-red-500 focus:ring-red-500`; error message below in `text-xs text-red-400 mt-1`
- **Disabled Style**: `opacity-50 cursor-not-allowed bg-zinc-800`
- **Label Style**: `text-sm font-medium text-zinc-300 mb-1.5 block`
- **Required Indicator**: `text-red-400 ml-0.5` asterisk after label text
- **Helper Text**: `text-xs text-zinc-500 mt-1`
- **Select**: Same as input; custom chevron icon in `text-zinc-400`
- **Checkbox / Radio**: `accent-blue-600`; 16px; `rounded` for checkbox, `rounded-full` for radio
- **Textarea**: Same as input; `min-h-[80px] resize-y`

---

### Cards

- **Default**: `bg-zinc-900 border border-zinc-800 rounded-lg`
- **Padding**: `p-4` standard; `p-5` for content-heavy cards
- **Hover (interactive cards)**: `hover:border-zinc-700 transition-colors duration-150`
- **Shadow**: `shadow-sm` on default; none without hover
- **Kanban Task Card**:
  - `bg-zinc-800 border border-zinc-700 rounded-md p-3`
  - Hover: `border-zinc-600 shadow-sm`
  - Dragging: `shadow-lg border-blue-500/50 rotate-1 scale-102`
- **CTO Metric Card (exception)**:
  - `bg-gradient-to-br from-blue-600/20 to-indigo-600/10 border border-blue-500/30 rounded-lg p-5`

---

### Navigation

**Global Top Navigation Bar**:
- Height: 56px
- Background: `bg-zinc-950 border-b border-zinc-800`
- Contains: logo/wordmark (left), global nav links (center), active timer + user avatar (right)
- Timer display: `font-mono text-sm text-blue-400` with animated pulse dot when running

**Sidebar Navigation**:
- Width: 240px expanded / 64px collapsed
- Background: `bg-zinc-950` (matches app background — integrated, not floating)
- Border: `border-r border-zinc-800`
- Nav item default: `text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 rounded-md px-3 py-2 text-sm font-medium transition-colors`
- Nav item active: `text-zinc-100 bg-zinc-800 border-l-2 border-blue-500` (left accent stripe)
- Nav section header: `text-zinc-600 text-xs font-semibold uppercase tracking-wider px-3 py-2`

**Project Sub-Navigation (tabs)**:
- Style: `border-b border-zinc-800` tab bar below project header
- Tab default: `text-zinc-400 border-b-2 border-transparent px-4 py-3 text-sm font-medium`
- Tab active: `text-zinc-100 border-b-2 border-blue-500`

**Mobile Behavior**: Out of scope for MVP (desktop-first, min-width 1280px).

---

### Tables & Data Display

- **Header Row**: `bg-zinc-800/50 border-b border-zinc-800`; `text-zinc-400 text-xs font-medium uppercase tracking-wider px-4 py-3`
- **Data Row**: `border-b border-zinc-800/50 text-zinc-200 text-sm px-4 py-3`
- **Row Hover**: `hover:bg-zinc-800/50`
- **Zebra Striping**: No — hover feedback is sufficient for Tier 3
- **Selected Row**: `bg-blue-500/10 border-l-2 border-blue-500`
- **Sortable Column Header**: Arrow icon in `text-zinc-600`; active sort in `text-blue-400`
- **Pagination**: Below table; `text-zinc-400 text-sm`; page count with prev/next buttons
- **Empty State**: Brief icon + text — e.g., Lucide `Inbox` icon in `text-zinc-600` + `text-zinc-500 text-sm` message + optional action button

---

### Kanban Board

- **Board Background**: `bg-zinc-950` (same as app)
- **Column Container**: `bg-zinc-900/50 rounded-lg p-3` with fixed width 280px; columns are horizontally scrollable
- **Column Header**: Project-scoped label in `text-sm font-semibold text-zinc-300`; task count badge in `bg-zinc-800 text-zinc-400 text-xs rounded-full px-2 py-0.5`
- **Column accent bar**: 3px top border in the column's status color (Zinc / Blue / Amber / Emerald)
- **"Add task" button**: `text-zinc-500 hover:text-zinc-300 text-sm` inline at bottom of column
- **Drag handle**: Lucide `GripVertical` icon visible on card hover in `text-zinc-600`
- **Drop zone active**: `border-2 border-dashed border-blue-500/50 bg-blue-500/5 rounded-md min-h-[48px]`

---

### Modals & Overlays

- **Backdrop**: `bg-zinc-950/80 backdrop-blur-sm`
- **Modal container**: `bg-zinc-900 border border-zinc-800 rounded-lg shadow-lg`
- **Widths**: sm `max-w-sm`, md `max-w-lg` (default), lg `max-w-2xl`, xl `max-w-4xl`
- **Header**: `border-b border-zinc-800 px-6 py-4`; close button top-right as Ghost icon button
- **Body**: `px-6 py-5`
- **Footer**: `border-t border-zinc-800 px-6 py-4 flex justify-end gap-3`

---

## Layout Patterns

### Grid System

- **Base Grid**: 12-column CSS Grid; 24px gap
- **Content Max Width**: 1440px, centered with `mx-auto`
- **Prose Content Width**: `max-w-3xl` for documentation/text-heavy content

### Breakpoints

| Name | Min Width | Behavior |
|------|-----------|----------|
| Tablet | 768px | Not primary target; sidebar collapses to icon rail |
| Desktop | 1280px | Minimum supported — full layout with sidebar visible |
| Wide | 1440px | Max-width container locks; extra whitespace on sides |

### Page Layout

- **Primary Layout**: Fixed sidebar (240px) + fixed top nav (56px) + fluid content area
- **Sidebar Width**: 240px expanded; 64px icon-only collapsed; collapsible via toggle
- **Top Nav Height**: 56px, fixed, z-50
- **Content Area**: `ml-[240px] pt-[56px]` (or `ml-[64px]` collapsed); `p-6` internal padding
- **Kanban View Exception**: Full-width fluid layout with horizontal scroll for columns; content area padding reduced to `px-6 py-4`

### Content Zones

```
┌─────────────────────────────────────────────────────────────┐
│  TOP NAV (56px): Logo | Nav | Timer | Avatar                 │
├──────────────┬──────────────────────────────────────────────┤
│  SIDEBAR     │  CONTENT AREA                                 │
│  (240px)     │  ┌────────────────────────────────────────┐  │
│              │  │ Page Header (title + actions)          │  │
│  - Projects  │  ├────────────────────────────────────────┤  │
│  - Settings  │  │ Sub Nav Tabs (project view)            │  │
│  - Profile   │  ├────────────────────────────────────────┤  │
│              │  │ Main Content (kanban / table / form)   │  │
│              │  └────────────────────────────────────────┘  │
└──────────────┴──────────────────────────────────────────────┘
```

---

## Interaction Patterns

### Feedback & States

- **Loading (data fetch)**: Skeleton screens using `bg-zinc-800 animate-pulse rounded` shapes matching content layout — not spinners
- **Loading (user action)**: Spinner (Lucide `Loader2` with `animate-spin`) inside button; button disabled; text unchanged
- **Loading (file upload)**: Progress bar below upload area in `bg-blue-600` on `bg-zinc-800` track
- **Empty States**:
  - Icon: Lucide icon relevant to context (e.g., `LayoutKanban` for empty board, `Clock` for empty time log) in `text-zinc-600 w-10 h-10`
  - Message: `text-zinc-500 text-sm text-center`
  - CTA: Ghost or Secondary button below message
- **Error States**: Inline `text-red-400 text-xs` below affected field; toast for server errors
- **Success Feedback**: Toast notification (do not redirect unless required); inline checkmark for form saves

### Notifications & Alerts

- **Toast Position**: Top-right, stacked, `z-[100]`
- **Toast Sizes**: Fixed width 360px
- **Toast Variants**:
  - Success: `border-l-4 border-emerald-500 bg-zinc-900`
  - Error: `border-l-4 border-red-500 bg-zinc-900`
  - Warning: `border-l-4 border-amber-500 bg-zinc-900`
  - Info: `border-l-4 border-blue-500 bg-zinc-900`
- **Toast Duration**: 5 seconds auto-dismiss for success/info; persistent (manual close) for errors
- **In-App Notification Bell**: Badge count in `bg-red-500 text-white text-xs rounded-full` over Lucide `Bell` icon
- **Alert Banners (page-level)**: Full-width below page header; same border-left variant system as toasts
- **Confirmation Dialogs**: Modal pattern — never browser `confirm()`; Danger button on right, cancel on left

### Active Timer (Global)

The active timer is a special persistent UI element in the top navigation:

- **Running state**: Lucide `PlayCircle` icon in `text-emerald-400 animate-pulse`; elapsed time in `font-mono text-sm text-blue-400`; task name truncated in `text-zinc-300 text-sm max-w-[160px]`
- **Stop action**: `text-zinc-400 hover:text-red-400` stop icon button
- **No active timer**: Lucide `Clock` icon in `text-zinc-600`; `text-zinc-500 text-sm` "No active timer" text

---

## Accessibility Requirements

- **WCAG Level**: AA minimum across all modules; no exceptions for MVP
- **Color Contrast**:
  - Normal text (≤18px non-bold, ≤14px bold): 4.5:1 minimum
  - Large text (>18px or >14px bold): 3:1 minimum
  - UI components and graphical objects: 3:1 minimum
- **Validated Contrast Ratios** (dark mode):
  - `text-zinc-50` (#FAFAFA) on `bg-zinc-900` (#18181B): ~16.5:1 ✅
  - `text-zinc-200` (#E4E4E7) on `bg-zinc-900` (#18181B): ~12.4:1 ✅
  - `text-zinc-400` (#A1A1AA) on `bg-zinc-900` (#18181B): ~6.1:1 ✅
  - `text-blue-400` (#60A5FA) on `bg-zinc-900` (#18181B): ~5.7:1 ✅
  - `text-emerald-400` (#34D399) on `bg-zinc-900` (#18181B): ~7.1:1 ✅
  - `text-red-400` (#F87171) on `bg-zinc-900` (#18181B): ~5.2:1 ✅
  - `text-amber-400` (#FBBF24) on `bg-zinc-900` (#18181B): ~9.0:1 ✅
  - `text-white` on `bg-blue-600` (#2563EB): ~5.9:1 ✅
  - `text-zinc-600` (#52525B) on `bg-zinc-900` (#18181B): ~1.9:1 ⚠️ — use only for disabled/decorative text, never for informational content
- **Focus Indicators**: Visible 2px ring with 2px offset in `ring-blue-500` on all interactive elements; never `outline: none` without a replacement
- **Touch Targets**: 44×44px minimum for all interactive elements (buttons, icons, checkboxes)
- **Screen Reader**: ARIA labels on all icon-only buttons; `aria-live="polite"` regions for timer updates and toast notifications; `role="status"` on loading indicators
- **Keyboard Navigation**: Logical DOM order matching visual order; `Tab` navigates all interactive elements; `Escape` closes modals and dropdowns; `Space`/`Enter` activates buttons; Kanban keyboard fallback (up/down to move cards) for accessibility
- **Status Communication**: All status indicators (Kanban columns, priority, worth badges) use both color AND text/icon — never color alone

---

## Anti-Patterns & Constraints

- **CRITICAL — No gradient main surfaces**: Gradients are reserved exclusively for CTO Dashboard metric cards. Main cards, sidebar, and content areas use solid Zinc surfaces. Gradients on standard UI signals consumer-product aesthetics, which is inappropriate for a developer productivity tool.
- **CRITICAL — No AI purple/pink branding**: Purple and pink gradient schemes are strongly associated with consumer AI apps. DPT is a professional internal tool — stick to Zinc + Blue.
- **HIGH — No infinite scroll on time entries or audit-sensitive data**: Time logs and task history require pagination. Users need to find specific entries for billing disputes and performance reviews. Infinite scroll destroys navigability.
- **HIGH — No carousel for project data or tasks**: Kanban cards and project lists must be fully visible. Carousels hide content and reduce accessibility.
- **MEDIUM — No custom scrollbars**: Avoid CSS custom scrollbar styling — causes cross-browser issues and can interfere with assistive technologies.
- **MEDIUM — No auto-playing animations or skeleton shimmer on every element**: Skeleton loaders are appropriate for initial page load, not every interaction. Overuse of animation is distracting in a tool used for 8+ hours daily.
- **MEDIUM — No light-mode-first design decisions**: All design decisions start from dark mode. If a light toggle is added post-MVP, it derives from the dark system — not the reverse.
- **LOW — No stock photography**: DPT uses icons (Lucide) and typography for empty states and onboarding — no stock photos or generic illustrations.
- **LOW — No font sizes below 12px**: Even at Tier 3 density, 12px (Caption) is the minimum for any legible text. Content at 10-11px is inaccessible.
- **LOW — No colour-only status communication**: Every status (Kanban column, priority, worth) must have text or icon alongside colour for colourblind accessibility.

---

## Tech Stack Integration Notes

### Implementation Approach

- **CSS Strategy**: Tailwind CSS utility classes exclusively. CSS custom properties (`--color-*`) defined in `globals.css` for runtime theming. No inline styles except for dynamic values (e.g., Recharts custom fill colors).
- **Component Library**: shadcn/ui. Components are copy-pasted into `src/components/ui/` — do not modify the base shadcn component files. Extend by wrapping in feature-specific components.
- **Theme Configuration**: `tailwind.config.ts` extended with project tokens. `globals.css` defines CSS variables for dark mode (default). shadcn/ui CLI `init` with Zinc as base color.
- **Design Tokens Format**: CSS custom properties + Tailwind config extension (both in sync).
- **Icon Integration**: `lucide-react` package. Import individually — no barrel imports. Default size prop `size={16}` or `size={20}`.
- **Charts**: `recharts` library with custom color palette per the CTO Dashboard elevated palette above. Wrap in `ResponsiveContainer` always.

### Tailwind Config Extension

```ts
// tailwind.config.ts (extend section)
theme: {
  extend: {
    fontFamily: {
      sans: ['Inter', 'system-ui', 'sans-serif'],
      mono: ['JetBrains Mono', 'Menlo', 'monospace'],
    },
    colors: {
      brand: {
        50:  '#eff6ff',
        100: '#dbeafe',
        500: '#3b82f6',
        600: '#2563eb',
        700: '#1d4ed8',
      },
    },
    animation: {
      'pulse-slow': 'pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
    },
  },
},
```

### shadcn/ui Init Configuration

```bash
# Run once at project setup
npx shadcn-ui@latest init
# Select: TypeScript ✓ | Style: Default | Base color: Zinc | CSS variables: Yes | Dark mode: class
```

After init, `globals.css` will have `:root` and `.dark` variable blocks. Since dark mode is default, set `<html class="dark">` globally and remove the light-mode `:root` block (or keep it for the future light toggle).

### Key shadcn/ui Components to Install

```bash
npx shadcn-ui@latest add button input label select textarea checkbox
npx shadcn-ui@latest add card dialog dropdown-menu popover tooltip
npx shadcn-ui@latest add table badge avatar separator
npx shadcn-ui@latest add toast command sheet tabs progress
```

---

## Client-Specific Overrides

| Override | Preference | Default Recommendation | Reason |
|----------|-----------|----------------------|--------|
| CTO Dashboard visual tier | Tier 1 elevated (gradients, richer charts) | Tier 3 minimal (flat surfaces) | CTO is the primary decision-maker; dashboard is a showcase view, not a daily tool |
| Default color mode | Dark only (no toggle for MVP) | Dark + light toggle | Team preference; dev tools are dark-mode native; saves implementation time |
| Min supported viewport | 1280px desktop only | Fully responsive (mobile-first) | Internal tool; no mobile requirement stated for Phase 1 |
| Worth badge prominence | Always visible on project cards and headers | Optional contextual display | Business priority signal; must be immediately legible to all stakeholders |
| Timer in global nav | Persistent, always visible when active | Contextual (only on task page) | Core daily workflow; developers must never miss that a timer is running |

---

## References

- **Design Inspiration**: Linear.app (dark, dense, keyboard-first); Vercel Dashboard (dark surfaces, structured sidebar)
- **Component Library Docs**: [shadcn/ui](https://ui.shadcn.com) — Zinc base, dark mode default
- **Icon Library**: [Lucide React](https://lucide.dev)
- **Chart Library**: [Recharts](https://recharts.org)
- **Drag & Drop**: [@dnd-kit/core + @dnd-kit/sortable](https://dndkit.com) — Kanban board
- **Typography**: [Inter](https://rsms.me/inter/) + [JetBrains Mono](https://www.jetbrains.com/lp/mono/) — both available on Google Fonts
