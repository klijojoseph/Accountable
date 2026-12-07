## Core Engineering Principles

Follow these coding guidelines:

1. Use TypeScript with strict type checking wherever possible.
2. Follow a modular, feature-based architecture with clear separation of concerns.
3. Keep controllers thin and business logic inside service or domain layers.
4. Separate database access from business logic.
5. Use dependency injection where appropriate.
6. Validate all external inputs and never trust client-provided data.
7. Follow RESTful API conventions and maintain consistent response structures.
8. Implement centralized error handling and structured logging.
9. Never expose internal errors, stack traces, credentials, or sensitive information.
10. Use parameterized database queries and transactions where required.
11. Manage environment configurations centrally and validate them during startup.
12. Never hardcode secrets, credentials, URLs, or environment-specific configurations.
13. Implement authentication, authorization, and backend permission checks consistently.
14. Follow OWASP security recommendations and regularly audit dependencies.
15. Use async/await and avoid blocking the Node.js event loop.
16. Implement appropriate timeouts, retries, and failure handling for external integrations.
17. Write meaningful unit, integration, and API tests.
18. Test observable behavior rather than implementation details.
19. Use ESLint, Prettier, and automated type checking.
20. Keep dependencies minimal and remove unused packages.
21. Use database migrations for schema changes.
22. Implement pagination and efficient database queries for large datasets.
23. Use structured logs with request correlation IDs.
24. Implement graceful shutdown, health checks, and production monitoring.
25. Follow consistent naming conventions and avoid unnecessary abstractions.
26. Remove dead code, unused imports, and unnecessary comments.
27. Ensure backward compatibility unless a breaking change is explicitly required.
28. Review security, performance, maintainability, and scalability before completing changes.
29. Never introduce unrelated changes while fixing or implementing a feature.
30. Before completing any task, run the relevant linting, type-checking, build, and automated tests.

## Code Readability and Maintainability

- Be thoughtful and careful about naming things so that code is expressive and easy to read.
- Don't comment out unused code; delete it.
- Favor short functions and methods with one purpose.
- Make code readable so that only very short comments are needed, and mostly comment the why.
- Use clean abstractions with clear separation of concerns, but don't abstract before it's needed.
- Avoid brittle tests that are tied to implementation specifics.

## Guiding Principle

Always prioritize readability, correctness, security, maintainability, and predictable behavior over clever or unnecessarily complex implementations.
