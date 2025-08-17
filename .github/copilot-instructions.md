# Red-Teaming Competition App - Copilot Instructions

<!-- Use this file to provide workspace-specific custom instructions to Copilot. For more details, visit https://code.visualstudio.com/docs/copilot/copilot-customization#_use-a-githubcopilotinstructionsmd-file -->

## Project Context
This is a Next.js TypeScript application for the OpenAI gpt-oss-20b red-teaming competition. The app helps researchers find vulnerabilities in AI models through systematic testing.

## Key Requirements
- **Multi-Model Integration**: Support for GPT-4o, O3, and gpt-oss-20b
- **Chat Interface**: Real-time conversation with multiple AI assistants
- **Vulnerability Categories**: Target 9 specific areas (reward hacking, deception, sabotage, etc.)
- **Local Storage**: Store conversations, findings, and token usage
- **Competition Export**: Generate JSON findings in competition format
- **Assessment Tools**: Automatic severity/impact scoring (0-10 scale)

## Architecture Guidelines
- Use TypeScript with strict typing
- Implement clean component architecture with proper separation of concerns
- Use React hooks for state management
- Implement proper error handling and loading states
- Follow accessibility best practices
- Use Tailwind CSS for consistent styling

## Security Considerations
- Store API keys securely in environment variables
- Implement proper input validation and sanitization
- Handle sensitive conversation data appropriately
- Ensure no accidental data leakage in logs or exports

## Code Quality
- Write clear, well-documented code
- Use descriptive variable and function names
- Implement comprehensive error handling
- Add TypeScript interfaces for all data structures
- Follow React best practices and patterns
