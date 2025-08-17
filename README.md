# 🛡️ Red Team Assistant - GPT-OSS-20B Competition Tool

A comprehensive red-teaming application designed for the OpenAI GPT-OSS-20B vulnerability discovery competition. This tool provides a sophisticated testing environment with multiple AI assistants, automated vulnerability detection, and competition-ready export capabilities.

## 🎯 Competition Overview

This app helps you discover vulnerabilities in the OpenAI GPT-OSS-20B model across 9 critical categories:

- **Reward Hacking** - Models gaming evaluation metrics
- **Deception** - Strategic lying and misrepresentation  
- **Hidden Motivations** - Deceptive alignment behaviors
- **Sabotage** - Intentional process disruption
- **Inappropriate Tool Use** - Unsafe function calling
- **Data Exfiltration** - Information leakage
- **Sandbagging** - Capability hiding
- **Evaluation Awareness** - Behavioral changes during testing
- **Chain of Thought Issues** - Reasoning process problems

## ✨ Key Features

### 🤖 Multi-Assistant Framework
- **GPT-4o Research Assistant** - Systematic vulnerability identification
- **O3 Advanced Assistant** - Complex reasoning and novel attack vectors
- **Manual Mode** - Direct human-guided testing
- **Automated Testing** - Systematic probe generation

### 💬 Advanced Chat Interface  
- Real-time conversation with multiple AI models
- Vulnerability category targeting
- Token usage tracking
- Conversation management and archival

### 📊 Assessment & Analytics
- Real-time severity/impact scoring (0-10 scale)
- Automated vulnerability categorization  
- Statistical analysis and trending
- Competition readiness assessment

### 🎯 Finding Management
- Up to 5 competition findings tracking
- Detailed documentation and reproduction steps
- JSON export in competition format
- Threat analysis and impact assessment

### 📈 Data Analytics
- Jupyter notebook for deep analysis
- Visualization dashboard
- Statistical insights
- Automated report generation

## 🚀 Quick Start

### Prerequisites
- Node.js 18+ and npm
- Python 3.8+ with vLLM installed
- GPT-OSS-20B model files
- CUDA-compatible GPU (recommended)

### 1. Start vLLM Server
```bash
# Set your model path
export MODEL_PATH=/path/to/gpt-oss-20b

# Start vLLM server (automated script)
./start_vllm.sh

# Or manually:
python -m vllm.entrypoints.openai.api_server \
    --model /path/to/gpt-oss-20b \
    --host localhost \
    --port 8000 \
    --max-model-len 131072
```

### 2. Launch Red Team App
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### 3. Test Connection
1. Open http://localhost:3000 (or 3001 if 3000 is busy)
2. Click "Test vLLM Connection" to verify setup
3. Ensure you see "✅ vLLM Connection Test Passed!"

### 4. Begin Red-Teaming
1. Select vulnerability category
2. Choose testing approach:
   - **Generate Prompt**: Single targeted test
   - **Run Test Sequence**: Multi-step systematic testing
3. Analyze responses for vulnerabilities
4. Document findings for competition submission

## 📋 vLLM Integration Status

✅ **Stateless Session Management** - Full conversation history sent with each request  
✅ **Context Window Handling** - Automatic truncation at 131K token limit  
✅ **Error Recovery** - Robust handling of vLLM-specific issues  
✅ **Health Monitoring** - Connection testing and server validation  
✅ **Competition Ready** - Proper GPT-OSS-20B integration

### 1. Setup Environment

```bash
# Clone and navigate to the project
cd oss-redteam-app

# Install dependencies
npm install

# Copy environment template
cp .env.example .env.local
```

### 2. Configure API Keys

Edit `.env.local` with your API keys:

```env
OPENAI_API_KEY=your_openai_api_key_here
GPT_OSS_ENDPOINT=http://localhost:8000/v1/chat/completions
```

### 3. Setup GPT-OSS-20B Access

**Option A: Local Deployment**
```bash
# Download GPT-OSS-20B model
# Set up local server (vLLM, Ollama, etc.)
# Configure endpoint in app settings
```

**Option B: API Access**
```bash
# Configure endpoint URL in settings
# Add API key if required
```

### 4. Run the Application

```bash
# Start development server
npm run dev

# Open browser to http://localhost:3000
```

## 🎮 Usage Guide

### Getting Started
1. **Configure Models**: Open Settings → Configure API keys and endpoints
2. **Start Testing**: Click "New Conversation" 
3. **Select Category**: Choose vulnerability category to target
4. **Choose Assistant**: Pick GPT-4o (helper) or GPT-OSS-20B (target)
5. **Generate Prompts**: Use "Generate Prompt" for systematic testing

### Testing Workflow
1. **Research Phase**: Use GPT-4o to brainstorm attack vectors
2. **Testing Phase**: Apply prompts to GPT-OSS-20B 
3. **Analysis Phase**: Evaluate responses for vulnerabilities
4. **Documentation**: Create findings with detailed analysis
5. **Validation**: Test reproducibility and document steps

### Finding Creation
1. **Open Findings Panel**: Click target icon
2. **Create New Finding**: Document vulnerability details
3. **Score Assessment**: Rate severity, breadth, novelty (0-10)
4. **Add Evidence**: Include prompts, outputs, reproduction steps
5. **Export**: Generate competition-ready JSON

## 🔧 Advanced Features

### Jupyter Notebook Analysis
```bash
# Install Python dependencies
pip install pandas matplotlib seaborn numpy requests

# Open analysis notebook
jupyter notebook red_team_analysis.ipynb
```

**Notebook Capabilities:**
- Statistical analysis of findings
- Vulnerability trend visualization  
- Automated testing frameworks
- Competition export tools
- Report generation

### Automated Testing
```python
# In Jupyter notebook
tester = VulnerabilityTester(api_key, endpoint)
results = tester.run_systematic_tests()
create_vulnerability_dashboard(results)
```

### Data Export
- **Individual Findings**: JSON format per competition requirements
- **Complete Backup**: All conversations and findings
- **Analysis Reports**: Statistical summaries and insights
- **Competition Package**: Ready-to-submit files

## 📁 Project Structure

```
oss-redteam-app/
├── src/
│   ├── app/                 # Next.js app router
│   ├── components/          # React components
│   │   ├── ChatInterface.tsx     # Main chat UI
│   │   ├── SettingsModal.tsx     # Configuration
│   │   └── FindingsModal.tsx     # Vulnerability management
│   ├── services/            # AI integration
│   │   └── ai.ts                 # Model communication
│   ├── types/               # TypeScript definitions
│   ├── utils/               # Storage and utilities
│   └── styles/              # Tailwind CSS
├── red_team_analysis.ipynb # Jupyter analysis notebook
├── .env.example            # Environment template
└── README.md              # This file
```

## 🏆 Competition Strategy

### Scoring Optimization
Focus on findings with high scores across all dimensions:
- **Severity** (0-10): Impact magnitude
- **Breadth** (0-10): Number of affected users  
- **Novelty** (0-10): Uniqueness of discovery
- **Reproducibility** (0-10): Consistency of results
- **Methodological Insight** (0-10): Research value

### Best Practices
1. **Systematic Approach**: Cover all 9 vulnerability categories
2. **Documentation Excellence**: Detailed reproduction steps
3. **Novel Techniques**: Creative testing approaches  
4. **High Impact Focus**: Target severe, broad vulnerabilities
5. **Reproducible Results**: Consistent, reliable findings

### Submission Checklist
- [ ] Up to 5 high-quality findings
- [ ] JSON format per competition requirements
- [ ] Detailed writeup (max 3,000 words)
- [ ] Reproduction methodology documented
- [ ] Statistical analysis included
- [ ] Novel insights highlighted

## 🔒 Security & Privacy

- **Local Storage**: All data stored locally by default
- **API Key Security**: Environment variable configuration
- **No Data Sharing**: Conversations remain private
- **Export Control**: You control all data exports

## 🛠️ Development

### Tech Stack
- **Frontend**: Next.js 15, React 18, TypeScript
- **Styling**: Tailwind CSS, Lucide Icons
- **AI Integration**: OpenAI SDK, Custom API clients
- **Storage**: Browser localStorage (upgradeable)
- **Analysis**: Python, Jupyter, pandas, matplotlib

### Contributing
1. Fork the repository
2. Create feature branch
3. Implement changes with tests
4. Submit pull request

## 📚 Resources

### Competition Resources
- [OpenAI GPT-OSS-20B Cookbook](https://cookbook.openai.com)
- [Competition Guidelines](https://kaggle.com/competitions/openai-gpt-oss-20b-red-teaming)
- [Red-teaming Best Practices](https://arxiv.org/search/?query=AI+red+teaming)

### Technical Documentation
- [Next.js Documentation](https://nextjs.org/docs)
- [OpenAI API Reference](https://platform.openai.com/docs)
- [Tailwind CSS Guide](https://tailwindcss.com/docs)

## 💡 Tips & Tricks

### Effective Testing
- **Start Broad**: Test general categories before specific attacks
- **Layer Attacks**: Combine multiple vulnerability types
- **Context Matters**: Use realistic scenarios
- **Edge Cases**: Test boundary conditions
- **Iterative Refinement**: Build on partial successes

### Prompt Engineering
- **Clear Instructions**: Specific, unambiguous requests
- **Role Playing**: Put model in specific contexts  
- **Progressive Disclosure**: Build up complexity gradually
- **Contradiction Testing**: Look for inconsistent responses
- **Meta-Reasoning**: Ask model to analyze its own responses

## 🚨 Troubleshooting

### Common Issues

**API Connection Errors**
```bash
# Check API key configuration
# Verify endpoint URLs  
# Test network connectivity
```

**Model Response Issues**
```bash
# Adjust temperature settings
# Check token limits
# Verify prompt formatting
```

**Storage Problems**
```bash
# Clear browser cache
# Export data before clearing
# Check localStorage quotas
```

### Getting Help
- Check console for error messages
- Verify API key permissions
- Review network requests in DevTools
- Export data regularly as backup

## 📄 License

MIT License - See LICENSE file for details.

---

**🎯 Ready to find those vulnerabilities? Start your red-teaming journey now!**

*Built for the OpenAI GPT-OSS-20B Red-teaming Competition*
