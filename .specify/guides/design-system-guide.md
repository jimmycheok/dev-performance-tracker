# Design System Selection Guide

**Version**: 1.0.0
**Last Updated**: 2026-03-30

This guide helps the `/speckit.design` command select the right design system, component library, and visual approach based on the application type. It ensures the generated UI matches the context — attractive and polished for client-facing apps, clean and information-dense for enterprise tools.

---

## Quick Decision Matrix

| Application Type | Component Library | CSS Framework | Visual Style | Priority |
|-----------------|-------------------|---------------|-------------|----------|
| Client-Facing Web App | **shadcn/ui** + Radix UI | Tailwind CSS | Modern, animated, illustrative | Aesthetics + UX |
| Client-Facing Landing/Marketing | **shadcn/ui** or custom | Tailwind CSS | Bold, editorial, high-impact | Visual appeal + conversion |
| Enterprise Admin / Backoffice | **Carbon Design System** | Carbon CSS / Sass | Clean, structured, data-dense | Clarity + efficiency |
| ERP / Finance Application | **Carbon Design System** | Carbon CSS / Sass | Professional, tabular, precise | Data accuracy + density |
| Internal Developer Tool | **shadcn/ui** (minimal config) | Tailwind CSS | Functional, minimal, fast | Speed + information density |
| Mobile App (React Native) | **React Native Paper** or **Tamagui** | NativeWind / StyleSheet | Platform-native feel | Performance + native UX |
| Dashboard / Analytics | **Tremor** + shadcn/ui | Tailwind CSS | Data-viz focused, clean grid | Data clarity + interactivity |
| Healthcare / Medical | **Carbon Design System** | Carbon CSS / Sass | Calm, accessible, WCAG AAA | Accessibility + trust |
| E-Commerce / Marketplace | **shadcn/ui** + custom components | Tailwind CSS | Product-focused, image-rich | Conversion + visual appeal |
| EdTech / Learning Platform | **shadcn/ui** | Tailwind CSS | Friendly, approachable, guided | Engagement + readability |

---

## Tier 1: Client-Facing Applications

### When to use this tier
- Product is used directly by end customers or clients
- First impressions and visual appeal matter
- Brand differentiation is important
- The client has specific aesthetic expectations

### Recommended Stack

```
Component Library: shadcn/ui (built on Radix UI primitives)
CSS Framework:     Tailwind CSS
Icons:             Lucide React
Animations:        Framer Motion
Illustrations:     Custom SVG or libraries (unDraw, Storyset, Blush)
Charts:            Recharts or Tremor
```

### Design Characteristics

| Aspect | Approach |
|--------|----------|
| **Visual Style** | Modern, polished, with subtle depth (shadows, gradients) |
| **Animations** | Micro-interactions on hover, page transitions, skeleton loaders, staggered list reveals |
| **Illustrations** | Custom or curated illustrations for empty states, onboarding, error pages |
| **Typography** | Expressive heading fonts paired with clean body text (e.g., Cal Sans + Inter, Outfit + Inter) |
| **Color** | Vibrant primary + generous whitespace, accent colors for CTAs |
| **Spacing** | Generous — airy layouts with breathing room |
| **Border Radius** | Rounded (8-16px for cards, full-round for avatars/badges) |
| **Shadows** | Layered shadow system (sm, md, lg, xl) for depth hierarchy |
| **Empty States** | Illustrated with helpful CTA — never just "No data found" |
| **Loading States** | Skeleton screens with shimmer animation, not spinners |
| **Dark Mode** | Recommended — well-tuned dark palette, not just inverted colors |

### Why shadcn/ui for client-facing

- Fully customizable — not opinionated about visual style
- Built on Radix UI primitives — excellent accessibility out of the box
- Tailwind-native — design tokens map directly to utility classes
- Copy-paste model — components live in your codebase, full control
- Active community with frequent new components and patterns
- Works seamlessly with Framer Motion for animations
- Supports theming via CSS variables — easy brand customization

### Example: Client-Facing SaaS App

```
Primary Font:     Inter (body) + Cal Sans (headings)
Color:            Indigo-600 primary, Emerald-500 success accent
Style:            Soft shadows, 12px border radius, glassmorphism cards
Animations:       Page fade-in, hover scale on cards, skeleton loaders
Illustrations:    unDraw illustrations for empty states and onboarding
Layout:           Sidebar navigation with animated transitions
```

### Sub-Categories

#### Landing Pages & Marketing Sites
- **Extra focus**: Hero sections, scroll animations, testimonial carousels
- **Add**: GSAP or Framer Motion for scroll-triggered animations
- **Add**: Lottie for complex animated illustrations
- **Typography**: More expressive — variable fonts, large heading sizes

#### Consumer Mobile Apps (React Native)
- **Component Library**: React Native Paper (Material Design) or Tamagui (universal)
- **Animations**: React Native Reanimated + Gesture Handler
- **Style**: Follow platform conventions (iOS: SF Pro, Android: Roboto)
- **Navigation**: Bottom tabs for primary, stack for detail views

---

## Tier 2: Enterprise Applications

### When to use this tier
- Application is for business operations (admin panels, backoffice, ERP, finance)
- Users are trained employees who use the app daily
- Information density and efficiency matter more than visual flair
- Content comprehension and data accuracy are critical
- Accessibility and consistency across large feature sets are key

### Recommended Stack

```
Component Library: IBM Carbon Design System (@carbon/react)
CSS Framework:     Carbon Sass / CSS (or Tailwind with Carbon tokens)
Icons:             Carbon Icons (@carbon/icons-react)
Charts:            Carbon Charts (@carbon/charts-react)
Data Tables:       Carbon DataTable (built-in, feature-rich)
```

### Design Characteristics

| Aspect | Approach |
|--------|----------|
| **Visual Style** | Clean, structured, professional — form follows function |
| **Animations** | Minimal — only functional transitions (accordion, modal, dropdown) |
| **Illustrations** | Rarely used — data and content speak for themselves |
| **Typography** | IBM Plex Sans (all weights), IBM Plex Mono for data/code |
| **Color** | Neutral-dominant with blue accents, muted semantic colors |
| **Spacing** | Compact — 8px grid system, dense but organized |
| **Border Radius** | Minimal (0-4px) — sharp, business-like |
| **Shadows** | Minimal or none — rely on borders and background differentiation |
| **Empty States** | Simple text messages with action links |
| **Loading States** | Inline loading indicators, progress bars for batch operations |
| **Dark Mode** | Available via Carbon themes (g90, g100) — optimized for long sessions |

### Why Carbon Design System for enterprise

- Designed by IBM specifically for complex enterprise applications
- Battle-tested in Fortune 500 enterprise environments
- Comprehensive data table component with sorting, filtering, pagination, batch actions
- Built-in accessibility — WCAG AA compliant out of the box
- Structured grid system (2x Grid) for consistent dense layouts
- Extensive icon library (1000+) designed for productivity apps
- Strong documentation and design guidelines for consistent implementation
- Carbon Charts library for integrated data visualization
- Shell component for complex multi-level navigation patterns

### Example: ERP / Finance Application

```
Primary Font:     IBM Plex Sans (body + headings) + IBM Plex Mono (numbers/data)
Color:            Blue-60 primary, Gray-100 surfaces, minimal accent usage
Style:            Sharp corners (2px radius), thin borders, no shadows
Data Display:     Dense tables with inline editing, structured forms
Navigation:       Carbon UI Shell with side navigation and breadcrumbs
Layout:           Full-width content area, collapsible left panel, fixed header
```

### Sub-Categories

#### Admin Backoffice / CMS
- **Key components**: DataTable, Tabs, Modal, MultiSelect, DatePicker
- **Layout**: Master-detail pattern — list on left, detail on right
- **Focus**: Batch actions, bulk editing, search/filter efficiency
- **Data**: Heavy table usage with column customization

#### ERP Systems
- **Key components**: DataTable, TreeView, ProgressIndicator, Accordion
- **Layout**: Multi-panel with contextual sidebars
- **Focus**: Workflow visualization, status tracking, drill-down navigation
- **Data**: Hierarchical data display, master-detail-detail patterns

#### Finance / Accounting Applications
- **Key components**: DataTable, NumberInput, StructuredList, Tile
- **Layout**: Tab-heavy with financial summaries and drill-down
- **Focus**: Numeric precision, audit trails, report generation
- **Typography**: Monospace for all financial figures (alignment matters)
- **Color**: Conservative — avoid red for non-error states, use arrows/icons for loss/gain

#### Healthcare / Medical Systems
- **Key components**: DataTable, Tag, Notification, Modal
- **Layout**: Dashboard with patient overview, detail cards
- **Focus**: WCAG AAA accessibility, large text options, high contrast
- **Color**: Calming blues and teals, avoid alarming reds except for critical alerts
- **Extra**: Print stylesheet for medical records, keyboard-only navigation support

---

## Tier 3: Internal Tools & Developer Apps

### When to use this tier
- Application is for internal team use (developer tools, monitoring, task trackers)
- Users are technical and prefer efficiency over aesthetics
- Speed of development matters — ship fast, iterate later
- Information density is important but aesthetics still matter

### Recommended Stack

```
Component Library: shadcn/ui (minimal configuration)
CSS Framework:     Tailwind CSS
Icons:             Lucide React
Charts:            Tremor (for dashboards) or Recharts
Data Tables:       TanStack Table + shadcn/ui table primitives
```

### Design Characteristics

| Aspect | Approach |
|--------|----------|
| **Visual Style** | Functional, clean, minimal decoration |
| **Animations** | Minimal — fast transitions, no fluff |
| **Illustrations** | Rarely used — emoji or icons for personality |
| **Typography** | System font stack or Inter, monospace for data |
| **Color** | Neutral-heavy with one accent, dark mode default |
| **Spacing** | Compact but not cramped — 6-8px base unit |
| **Border Radius** | Medium (6-8px) — modern but not decorative |
| **Shadows** | Subtle — just enough for depth differentiation |
| **Empty States** | Brief text with action links |
| **Loading States** | Skeleton screens or simple spinners |
| **Dark Mode** | Default — most developer tools prefer dark |

### Why shadcn/ui (minimal) for internal tools

- Fastest time to functional UI
- Components are customizable but work great with defaults
- Copy-paste model means no dependency bloat
- Tailwind utility classes are quick for rapid iteration
- Dark mode is well-supported out of the box
- TanStack Table integration for complex data needs

### Example: Internal Task Tracker

```
Primary Font:     Inter (body) + JetBrains Mono (code/data)
Color:            Zinc-based neutrals, Blue-500 accent, dark mode default
Style:            6px radius, subtle borders, minimal shadows
Data:             Compact tables, kanban boards, inline editing
Navigation:       Top bar with simple nav, no sidebar needed
Layout:           Single column with stacked cards/sections
```

---

## Design System Selection Flowchart

```
Start: What type of application?
│
├── Client/Customer facing?
│   ├── Web app → shadcn/ui + Tailwind + Framer Motion
│   ├── Landing/Marketing → shadcn/ui + Tailwind + GSAP/Lottie
│   ├── Mobile (React Native) → React Native Paper or Tamagui
│   └── E-Commerce → shadcn/ui + Tailwind (image-optimized)
│
├── Enterprise/Business operations?
│   ├── Admin/Backoffice → Carbon Design System
│   ├── ERP → Carbon Design System
│   ├── Finance/Accounting → Carbon Design System
│   └── Healthcare/Medical → Carbon Design System (WCAG AAA)
│
├── Internal team tool?
│   ├── Developer tool → shadcn/ui minimal + Tailwind (dark default)
│   ├── Monitoring dashboard → Tremor + shadcn/ui + Tailwind
│   └── Task tracker → shadcn/ui + Tailwind
│
└── Hybrid/Unclear?
    ├── Client-facing + data-heavy → shadcn/ui + Tailwind (polished)
    ├── Enterprise + modern feel → shadcn/ui styled like Carbon (structured)
    └── Ask user for clarification
```

---

## Cross-Cutting Guidelines

### Accessibility Requirements by Tier

| Tier | WCAG Level | Focus |
|------|-----------|-------|
| Client-Facing | AA minimum | Keyboard nav, screen readers, color contrast |
| Enterprise | AA minimum, AAA recommended | Full keyboard support, high contrast mode, screen reader optimized |
| Internal Tools | AA minimum | Keyboard shortcuts, logical tab order |
| Healthcare | AAA required | All of above + large text options + print accessibility |

### Animation Guidelines by Tier

| Tier | Amount | Types | Duration |
|------|--------|-------|----------|
| Client-Facing | Generous | Page transitions, hover effects, scroll-triggered, skeleton loaders, micro-interactions | 150-500ms |
| Enterprise | Minimal | Functional only — accordions, modals, dropdowns, loading indicators | 100-200ms |
| Internal Tools | Light | Hover feedback, skeleton loaders, toast notifications | 100-300ms |

### Typography Pairing Recommendations

| Application Type | Heading Font | Body Font | Data/Code Font |
|-----------------|-------------|-----------|----------------|
| Client-Facing SaaS | Cal Sans, Outfit, Plus Jakarta Sans | Inter, DM Sans | JetBrains Mono |
| Client-Facing Marketing | Playfair Display, Fraunces, Clash Display | Inter, Source Sans 3 | — |
| Enterprise Admin | IBM Plex Sans | IBM Plex Sans | IBM Plex Mono |
| Finance/ERP | IBM Plex Sans | IBM Plex Sans | IBM Plex Mono (tabular figures) |
| Internal Dev Tools | Inter, Geist | Inter, Geist | JetBrains Mono, Geist Mono |
| Dashboard/Analytics | Inter, DM Sans | Inter, DM Sans | JetBrains Mono |
| E-Commerce | Outfit, Plus Jakarta Sans | Inter, DM Sans | — |
| EdTech | Nunito, Quicksand, DM Sans | Inter, DM Sans | JetBrains Mono |

### Color Strategy by Domain

| Domain | Primary Direction | Avoid | Notes |
|--------|------------------|-------|-------|
| SaaS / Tech | Blue, Indigo, Violet | Orange (too casual) | Trustworthy, modern feel |
| Finance | Blue, Navy, Forest Green | Bright red (alarm), Pink | Conservative, trust-building |
| Healthcare | Teal, Calm Blue, Sage Green | Bright red (except critical alerts) | Calming, clinical |
| E-Commerce | Brand-dependent, warm accents | Dull grays for CTAs | Conversion-optimized |
| Education | Friendly blue, Green, Warm orange | Corporate navy, Dark gray | Approachable, encouraging |
| Developer Tools | Dark neutrals, Accent green/blue | Warm pastels | Dark-mode native |
| Real Estate / PropTech | Navy, Gold/Amber, Deep Green | Neon, childish colors | Premium, trustworthy |
| IoT / Monitoring | Dark theme, Status-color-heavy | Light-only themes | Ambient display optimized |

---

## Implementation Checklist

When `/speckit.design` generates a design system, validate against this checklist:

- [ ] Component library matches the application type from this guide
- [ ] Color palette aligns with domain color strategy
- [ ] Typography pairing is appropriate for the tier
- [ ] Animation amount matches the tier guidelines
- [ ] Accessibility level meets the tier requirements
- [ ] Anti-patterns from this guide are reflected in design-system.md
- [ ] Tech stack integration notes match the recommended stack
- [ ] Dark mode handling is appropriate for the application type
- [ ] Information density matches the tier (generous for client-facing, dense for enterprise)
- [ ] Empty/loading/error states match the tier approach
