# Technical Context: Next.js Starter Template

## Technology Stack

| Technology   | Version | Purpose                         |
| ------------ | ------- | ------------------------------- |
| Next.js      | 16.5.x  | React framework with App Router |
| React        | 19.3.x  | UI library                      |
| TypeScript   | 7.0.x   | Type-safe JavaScript            |
| Tailwind CSS | 4.3.x   | Utility-first CSS               |
| Bun          | 1.4.5   | Package manager & runtime       |
| Node.js      | 26.15.0 | LTS application runtime         |

## Development Environment

### Prerequisites

- Bun 1.4.5 (`curl -fsSL https://bun.sh/install | bash`)
- Node.js 26.15.0 LTS

### Commands

```bash
bun install        # Install dependencies
bun dev            # Start dev server (http://localhost:3000)
bun build          # Production build
bun start          # Start production server
bun lint           # Run ESLint
bun typecheck      # Run TypeScript type checking
```

## Project Configuration

### Next.js Config (`next.config.ts`)

- App Router enabled
- Default settings for flexibility

### TypeScript Config (`tsconfig.json`)

- Strict mode enabled
- Path alias: `@/*` → `src/*`
- Target: ESNext

### Tailwind CSS 4 (`postcss.config.mjs`)

- Uses `@tailwindcss/postcss` plugin
- CSS-first configuration (v4 style)

### ESLint (`eslint.config.mjs`)

- Uses `eslint-config-next`
- Flat config format

## Key Dependencies

### Production Dependencies

```json
{
  "next": "^16.5.2", // Framework
  "pako": "^3.0.3", // Share URL compression
  "react": "^19.3.1", // UI library
  "react-dom": "^19.3.1" // React DOM
}
```

### Dev Dependencies

```json
{
  "@typescript/native": "npm:typescript@^7.0.2",
  "typescript": "npm:@typescript/typescript6@^6.0.2",
  "@types/node": "^26.6.12",
  "@types/react": "^19.3.4",
  "@types/react-dom": "^19.3.0",
  "@tailwindcss/postcss": "^4.3.5",
  "tailwindcss": "^4.3.5",
  "eslint": "^10.17.0",
  "eslint-config-next": "^16.5.2"
}
```

TypeScript 7 provides the `tsc` CLI. The TypeScript 6 alias provides the
JavaScript compiler API used by `typescript-eslint`.

## File Structure

```
/
├── .gitignore              # Git ignore rules
├── package.json            # Dependencies and scripts
├── bun.lock                # Bun lockfile
├── next.config.ts          # Next.js configuration
├── tsconfig.json           # TypeScript configuration
├── postcss.config.mjs      # PostCSS (Tailwind) config
├── eslint.config.mjs       # ESLint configuration
├── public/                 # Static assets
│   └── .gitkeep
└── src/                    # Source code
    └── app/                # Next.js App Router
        ├── layout.tsx      # Root layout
        ├── page.tsx        # Home page
        ├── globals.css     # Global styles
        └── favicon.ico     # Site icon
```

## Technical Constraints

### Starting Point

- Minimal structure - expand as needed
- No database by default (use recipe to add)
- No authentication by default (add when needed)

### Browser Support

- Modern browsers (ES2020+)
- No IE11 support

## Performance Considerations

### Image Optimization

- Use Next.js `Image` component for optimization
- Place images in `public/` directory

### Bundle Size

- Tree-shaking enabled by default
- Tailwind CSS purges unused styles

### Core Web Vitals

- Server Components reduce client JavaScript
- Streaming and Suspense for better UX

## Deployment

### Build Output

- Server-rendered pages by default
- Can be configured for static export

### Environment Variables

- None required for base template
- Add as needed for features
- Use `.env.local` for local development
