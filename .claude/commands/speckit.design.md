---
description: Generate a project design system with UI/UX recommendations based on industry domain, client preferences, and tech stack.
handoffs:
  - label: Build Technical Plan
    agent: speckit.plan
    prompt: Create a plan for the spec with the design system. I am building with...
  - label: Implement Project
    agent: speckit.implement
    prompt: Start the implementation using the design system
    send: true
---

## User Input

```text
$ARGUMENTS
```

You **MUST** consider the user input before proceeding (if not empty).

## Purpose

Generate a comprehensive `design-system.md` artifact for the current feature that provides concrete, actionable visual design decisions. This bridges the gap between functional specifications and implementation by ensuring the generated UI matches client expectations rather than falling back to generic defaults.

The design system draws from:
1. The feature specification (spec.md) - especially the Visual & UX Expectations section
2. Industry/domain best practices and anti-patterns
3. Client-specific brand requirements and preferences
4. Tech stack constraints from plan.md (if available)
5. User input describing style preferences, reference designs, or brand guidelines

## Outline

1. **Setup**: Run `.specify/scripts/bash/check-prerequisites.sh --json` from repo root and parse JSON for FEATURE_DIR and AVAILABLE_DOCS list. All paths must be absolute. For single quotes in args like "I'm Groot", use escape syntax: e.g 'I'\''m Groot' (or double-quote if possible: "I'm Groot").

2. **Load context**: Read from FEATURE_DIR:
   - **REQUIRED**: spec.md (feature requirements, user scenarios, and Visual & UX Expectations section if present)
   - **OPTIONAL**: plan.md (tech stack decisions - CSS framework, component library, target platform)
   - **OPTIONAL**: research.md (technology decisions that affect design)
   - Load `.specify/memory/constitution.md` for any design-related principles
   - Load `.specify/templates/design-system-template.md` as the output structure

3. **Gather design requirements** through this process:

   a. **Extract from spec.md**: Parse the Visual & UX Expectations section (if present) for:
      - Client brand colors, logos, existing design language
      - Reference designs or competitor UIs mentioned
      - Specific style preferences (modern, corporate, playful, minimal, etc.)
      - Target audience and their expectations
      - Accessibility requirements
      - Platform targets (web, mobile, desktop, responsive)

   b. **Extract from user input ($ARGUMENTS)**: Parse for:
      - Industry/domain keywords (SaaS, fintech, healthcare, e-commerce, education, etc.)
      - Style preferences (minimalist, glassmorphism, corporate, vibrant, etc.)
      - Color preferences or brand colors
      - Reference URLs or design inspirations
      - Component library preferences (shadcn, MUI, Ant Design, etc.)
      - Framework constraints (Tailwind, CSS modules, styled-components, etc.)

   c. **Extract from plan.md** (if available): Parse for:
      - Primary Dependencies (React, Vue, Angular, etc.)
      - CSS/styling approach (Tailwind CSS, etc.)
      - Target platform and project type

4. **Load Design System Guide**: Read `.specify/guides/design-system-guide.md` to determine the correct design tier and component library:

   a. **Classify the application type** from context (spec.md + $ARGUMENTS):
      - **Tier 1 (Client-Facing)**: Customer-facing web apps, landing pages, consumer mobile apps, e-commerce
        - Component Library: **shadcn/ui** + Radix UI + Framer Motion
        - Style: Modern, animated, illustrative, generous spacing
      - **Tier 2 (Enterprise)**: Admin panels, backoffice, ERP, finance, healthcare
        - Component Library: **Carbon Design System** (@carbon/react)
        - Style: Clean, structured, data-dense, minimal decoration
      - **Tier 3 (Internal Tools)**: Developer tools, monitoring, internal task trackers
        - Component Library: **shadcn/ui** (minimal config), dark mode default
        - Style: Functional, compact, fast

   b. **Apply tier-specific guidelines** from the guide:
      - Select typography pairing from the guide's recommendation table
      - Apply color strategy from the domain-specific color table
      - Set animation amount per tier (generous → minimal → light)
      - Set accessibility level per tier (AA → AAA for healthcare)
      - Apply information density (generous → dense → compact)

   c. **Document the classification** in design-system.md header:
      - Application Type: [detected type]
      - Design Tier: [1/2/3]
      - Component Library: [selected library]
      - Reasoning: [why this tier was chosen]

5. **Design Intelligence Analysis**: Based on gathered context and the design tier from the guide, generate design recommendations using this reasoning framework:

   ### Industry-Specific Reasoning

   Apply domain-aware design rules. For each recommendation, cite the reasoning:

   **SaaS / Developer Tools**:
   - Clean, functional UI with high information density
   - Neutral color palettes with a single accent color
   - Monospace fonts for data/code, sans-serif for UI
   - Anti-pattern: Avoid playful illustrations for enterprise SaaS

   **Fintech / Banking**:
   - Trust-building design: blues, greens, conservative typography
   - High contrast for data tables and financial figures
   - Clear visual hierarchy for transaction flows
   - Anti-pattern: Avoid trendy gradients, neon colors, or experimental layouts

   **Healthcare / Medical**:
   - Calming colors (blues, teals, soft greens), high readability
   - Large touch targets for clinical environments
   - WCAG AAA compliance recommended
   - Anti-pattern: Avoid dark mode as default, red as primary action color

   **E-Commerce / Retail**:
   - Product-focused with generous whitespace
   - Strong CTAs with high-contrast action colors
   - Image-heavy layouts with fast loading considerations
   - Anti-pattern: Avoid information overload on product pages

   **Education / EdTech**:
   - Approachable, friendly design with clear navigation
   - Support for long-form content readability
   - Progress indicators and gamification elements
   - Anti-pattern: Avoid cluttered interfaces for learning environments

   **Internal Tools / Admin Panels**:
   - Dense but organized information display
   - Efficient data entry with keyboard shortcuts
   - Sidebar navigation with collapsible sections
   - Anti-pattern: Avoid consumer-app aesthetics for power-user tools

   **PropTech / Real Estate**:
   - Image and map-centric layouts
   - Premium feel with clean typography
   - Filter-heavy interfaces for property search
   - Anti-pattern: Avoid small images or text-heavy property listings

   **IoT / Dashboard**:
   - Data visualization focused with chart-heavy layouts
   - Real-time update indicators
   - Dark mode support for monitoring displays
   - Anti-pattern: Avoid light-only themes for monitoring use cases

   ### General Design Rules

   Apply these universal rules regardless of domain:

   - **Contrast**: All text must meet WCAG AA minimum (4.5:1 normal, 3:1 large)
   - **Touch Targets**: Minimum 44x44px for mobile interactions
   - **Loading States**: Every async operation needs a visible loading indicator
   - **Empty States**: Every list/table needs a meaningful empty state
   - **Error States**: Every form needs inline validation with clear error messages
   - **Responsive**: Design must work at all breakpoints (mobile-first recommended)
   - **Consistency**: Same action = same color/position/behavior across all screens
   - **Reduced Motion**: Always respect prefers-reduced-motion media query

   ### Anti-Pattern Detection

   Flag these common anti-patterns with severity:

   - **CRITICAL**: AI purple/pink gradient overuse for B2B (signals consumer product)
   - **CRITICAL**: Low contrast text (accessibility violation)
   - **HIGH**: Carousel for critical content (low engagement)
   - **HIGH**: Infinite scroll for audit-sensitive data (users need pagination)
   - **MEDIUM**: Custom scrollbars (accessibility and cross-browser issues)
   - **MEDIUM**: Auto-playing animations (motion sensitivity)
   - **LOW**: Generic stock illustrations (reduces perceived quality)

6. **Interactive Design Decisions**: If critical design decisions cannot be inferred, ask up to 3 targeted questions. Present each with a recommended option:

   Questions should cover (only if not already clear from context):
   - **Visual style direction**: "What visual style best matches your client's brand?"
   - **Color preference**: "Do you have brand colors, or should I recommend based on industry?"
   - **Component library**: "Which component library aligns with your tech stack?"

   Format each question as:

   ```markdown
   ## Design Decision [N]: [Topic]

   **Context**: [Why this decision matters]

   **Recommended**: Option [X] - [reasoning based on industry/domain analysis]

   | Option | Choice | Rationale |
   |--------|--------|-----------|
   | A | [Choice] | [Why this fits] |
   | B | [Choice] | [Why this fits] |
   | C | [Choice] | [Why this fits] |

   **Your choice**: _[Wait for user response, or accept "recommended"]_
   ```

   If user provides enough context in $ARGUMENTS or spec.md, skip questions and proceed directly.

7. **Generate design-system.md**: Fill the design system template with concrete values:

   a. **Color Palette**: Generate a complete palette with:
      - Primary color derived from brand/industry analysis
      - Full neutral scale (50-900)
      - Semantic colors (success, warning, error, info)
      - CSS variable names ready for implementation
      - Dark mode adjustments if applicable

   b. **Typography**: Select font pairing with:
      - Heading font (display/impact)
      - Body font (readability)
      - Code font (if applicable)
      - Complete size/weight/line-height scale
      - Google Fonts recommendation for easy integration

   c. **Component Patterns**: Define concrete styles for:
      - Buttons (primary, secondary, ghost, danger with all states)
      - Form elements (inputs, selects, checkboxes, validation states)
      - Cards (background, border, shadow, hover effects)
      - Navigation (style, active indicators, mobile behavior)
      - Tables (headers, rows, hover, empty states)

   d. **Layout Patterns**: Define:
      - Grid system and breakpoints
      - Page layout structure (sidebar, header, content area)
      - Spacing scale with token names
      - Container widths

   e. **Interaction Patterns**: Define:
      - Animation durations and easing curves
      - Loading states (skeleton, spinner, progress)
      - Feedback patterns (toasts, modals, alerts)
      - Empty states approach

   f. **Anti-Patterns**: List domain-specific patterns to avoid

   g. **Tech Stack Integration**: Based on plan.md or user input:
      - CSS strategy (Tailwind config, CSS variables, etc.)
      - Component library configuration
      - Theme setup approach
      - Design token format

8. **Write design-system.md**: Save to `FEATURE_DIR/design-system.md`

9. **Validation**: After generation, verify:
   - All color values are valid hex codes
   - Font recommendations are available on Google Fonts (or marked as self-hosted)
   - Contrast ratios meet WCAG AA for all text color + background combinations
   - No template placeholders remain (no `[BRACKET]` tokens)
   - Anti-patterns section is populated based on domain analysis
   - Tech stack integration section matches plan.md choices (if plan exists)

10. **Report completion**:
   - Path to generated design-system.md
   - Summary of design decisions made
   - Industry/domain detected and rules applied
   - Any anti-patterns flagged for the project
   - Contrast ratio validation results
   - Suggested next command: `/speckit.plan` (if not yet created) or `/speckit.implement`

## Key Rules

- Use absolute paths for all file operations
- Generate CONCRETE values, not placeholders - every color must have a hex code, every font a name
- When in doubt, choose the more conservative/professional option for the domain
- Always validate color contrast ratios against WCAG AA
- If plan.md specifies Tailwind CSS, include tailwind.config extension values
- If plan.md specifies shadcn/ui, align component styles with shadcn conventions
- Never recommend a font that requires paid licensing without flagging it
- Preserve any client-specific overrides from the spec's Visual & UX Expectations section
- The design system is a LIVING document - it can be regenerated or refined at any point
- Do not modify spec.md, plan.md, or any other existing artifact

## Integration with Other Commands

- **`/speckit.specify`**: Captures Visual & UX Expectations that feed into this command
- **`/speckit.plan`**: Consumes design-system.md during Phase 0.5 (Design Integration) to inform component choices and project structure
- **`/speckit.implement`**: Uses design-system.md as the source of truth for all visual decisions during UI task execution
- **`/speckit.analyze`**: Checks design-system.md consistency with spec requirements

## Examples

**Example 1: SaaS Dashboard**
```
/speckit.design SaaS analytics dashboard, modern minimal style, dark mode support, using React + Tailwind + shadcn/ui
```

**Example 2: E-Commerce with Brand**
```
/speckit.design E-commerce store for luxury fashion brand. Brand colors: #1a1a2e (navy), #e94560 (coral). Premium, editorial feel.
```

**Example 3: Internal Tool**
```
/speckit.design Internal developer task tracker. Clean, efficient, dense information display. Light theme.
```

**Example 4: From Spec Only**
```
/speckit.design
```
(Derives all design decisions from spec.md Visual & UX Expectations section)
