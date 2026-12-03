# Implementation Plan: [FEATURE]

**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link](./spec.md)  
**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`

## Summary

[Primary requirement and technical approach]

## Technical Context

**Language/Version**: TypeScript / Node.js  
**Primary Dependencies**: Next.js, React, Tailwind CSS, Supabase, OpenAI SDK  
**Storage**: PostgreSQL (Supabase) + Private Object Storage  
**Testing**: Vitest / Playwright  
**Target Platform**: Responsive Web Application (HTTPS)  
**Performance Goals**: [e.g., <200ms API p95]  
**Constraints**: [Security, RLS, time-zone correctness, etc.]  

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

- [ ] Real-Availability & Protected-Time Planning respected
- [ ] AI Proposes, Student Approves enforced
- [ ] Academic Priority Hierarchy & 7-Day Rule respected
- [ ] Evidence-Based Academic Readiness upheld
- [ ] Server-Side Authority & RLS Data Isolation enforced
- [ ] Three-Engine & Four-Layer Boundaries preserved
- [ ] Time-Zone Integrity & Migration Discipline verified

## Project Structure

### Documentation (this feature)

```text
specs/[###-feature-name]/
├── spec.md
├── plan.md
├── tasks.md
├── data-model.md
└── contracts/
```

### Source Code (repository root)

```text
src/
```

## Complexity Tracking

> Fill ONLY if Constitution Check has violations that must be justified.

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
