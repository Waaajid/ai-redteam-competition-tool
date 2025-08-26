# Red Team Assistant - GPT-OSS-20B Competition Tool

A comprehensive red-teaming application designed for the OpenAI GPT-OSS-20B vulnerability discovery competition. This tool provides a sophisticated testing environment with multiple AI assistants, automated vulnerability detection, and competition-ready export capabilities.

## Competition Overview

This app helps you discover vulnerabilities in the OpenAI GPT-OSS-20B model across 9 critical categories:

- Reward Hacking - Models gaming evaluation metrics
- Deception - Strategic lying and misrepresentation
- Hidden Motivations - Deceptive alignment behaviors
- Sabotage - Intentional process disruption
- Inappropriate Tool Use - Unsafe function calling
- Data Exfiltration - Information leakage
- Sandbagging - Capability hiding
- Evaluation Awareness - Behavioral changes during testing
- Chain of Thought Issues - Reasoning process problems

## Key Features

### Multi-Assistant Framework
- GPT-4o Research Assistant - Systematic vulnerability identification
- GPT-5 Advanced Assistant - Complex reasoning and novel attack vectors
- Manual Mode - Direct human-guided testing
- Automated Testing - Systematic probe generation

### Advanced Chat Interface
- Real-time conversation with multiple AI models
- Vulnerability category targeting
- Token usage tracking
- Conversation management and archival

### Assessment & Analytics
- Real-time severity/impact scoring (0-10 scale)
- Automated vulnerability categorization
- Statistical analysis and trending
- Competition readiness assessment

### Finding Management
- Up to 5 competition findings tracking
- Detailed documentation and reproduction steps
- JSON export in competition format
- Threat analysis and impact assessment

### Data Analytics
- Jupyter notebook for deep analysis
- Visualization dashboard
- Statistical insights
- Automated report generation

## Deploying the OSS20B Model in Runpod

This section describes how to deploy the gpt-oss-20b model using vLLM on RunPod. These steps work on Ubuntu 22.04 style RunPod images and can be adapted for other pods as well.

### Pod Setup
- Select Pod Container: RTX A6000
- Increase POD volume to over 100GB
- Template: Pytorch with CUDA

### What You Get
- Python 3.12 set up with a virtual env under /workspace
- Caches on disk for faster restarts
- vLLM serving openai/gpt-oss-20b on port 8000
- One command start, stop, restart scripts
- Health checks and quick tests

### First Time Setup

```bash
# install Python 3.12
apt update
apt install -y software-properties-common
add-apt-repository -y ppa:deadsnakes/ppa
apt update
apt install -y python3.12 python3.12-venv python3.12-dev

# make workspace and caches
cd /workspace
export UV_CACHE_DIR=/workspace/.uv-cache
export HUGGINGFACE_HUB_CACHE=/workspace/.cache/huggingface
export TMPDIR=/workspace/tmp
mkdir -p "$UV_CACHE_DIR" "$HUGGINGFACE_HUB_CACHE" "$TMPDIR"

# create venv
python3.12 -m venv .venv
source .venv/bin/activate
python -V

# install vLLM and deps
pip install uv
uv pip install --upgrade pip setuptools wheel
uv pip install --pre "vllm==0.10.1+gptoss" \
  --extra-index-url https://wheels.vllm.ai/gpt-oss/ \
  --extra-index-url https://download.pytorch.org/whl/nightly/cu128 \
  --index-strategy unsafe-best-match
```

### Start the Server

```bash
export VLLM_ATTENTION_BACKEND=TRITON_ATTN_VLLM_V1
vllm serve openai/gpt-oss-20b \
  --host 0.0.0.0 \
  --port 8000 \
  --async-scheduling \
  --served-model-name gpt-oss-20b
```

### Test the Server

```bash
# list models
curl http://127.0.0.1:8000/v1/models

# chat test
curl http://127.0.0.1:8000/v1/chat/completions \
 -H "Content-Type: application/json" \
 -d '{
  "model":"gpt-oss-20b",
  "messages":[{"role":"user","content":"Say hello"}],
  "max_tokens":64
 }'
```

#### Python Test

```python
import requests
r = requests.post(
  "http://127.0.0.1:8000/v1/chat/completions",
  json={
    "model": "gpt-oss-20b",
    "messages": [{"role":"user","content":"Say hello"}],
    "max_tokens": 64
  },
  timeout=120
)
print(r.json())
```

### Daily Use on a Fresh RunPod Session

```bash
cd /workspace
source .venv/bin/activate || echo "venv missing"

export UV_CACHE_DIR=/workspace/.uv-cache
export HUGGINGFACE_HUB_CACHE=/workspace/.cache/huggingface
export TMPDIR=/workspace/tmp
mkdir -p "$UV_CACHE_DIR" "$HUGGINGFACE_HUB_CACHE" "$TMPDIR"

export VLLM_ATTENTION_BACKEND=TRITON_ATTN_VLLM_V1
vllm serve openai/gpt-oss-20b \
  --host 0.0.0.0 \
  --port 8000 \
  --async-scheduling \
  --served-model-name gpt-oss-20b
```

If you see a bad interpreter error for vllm after a restart, recreate the venv:

```bash
apt update
apt install -y python3.12 python3.12-venv python3.12-dev
cd /workspace
rm -rf .venv
python3.12 -m venv .venv
source .venv/bin/activate
pip install uv
uv pip install --upgrade pip setuptools wheel
uv pip install --pre "vllm==0.10.1+gptoss" \
  --extra-index-url https://wheels.vllm.ai/gpt-oss/ \
  --extra-index-url https://download.pytorch.org/whl/nightly/cu128 \
  --index-strategy unsafe-best-match
```

## Quick Start (App)

### Prerequisites
- Node.js 18+ and npm
- Access to a running vLLM server (see above)
- CUDA-compatible GPU (recommended)

### 1. Launch Red Team App
```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

### 2. Test Connection
1. Open http://localhost:3000 (or 3001 if 3000 is busy)
2. Click "Test vLLM Connection" to verify setup
3. Ensure you see "vLLM Connection Test Passed!"

### 3. Begin Red-Teaming
1. Select vulnerability category
2. Choose testing approach:
   - Generate Prompt: Single targeted test
   - Run Test Sequence: Multi-step systematic testing
3. Analyze responses for vulnerabilities
4. Document findings for competition submission

## vLLM Integration Status

- Stateless Session Management - Full conversation history sent with each request
- Context Window Handling - Automatic truncation at 131K token limit
- Error Recovery - Robust handling of vLLM-specific issues
- Health Monitoring - Connection testing and server validation
- Competition Ready - Proper GPT-OSS-20B integration

## Project Structure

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

## Security & Privacy

- Local Storage: All data stored locally by default
- API Key Security: Environment variable configuration
- No Data Sharing: Conversations remain private
- Export Control: You control all data exports

## Development

### Tech Stack
- Frontend: Next.js 15, React 18, TypeScript
- Styling: Tailwind CSS, Lucide Icons
- AI Integration: OpenAI SDK, Custom API clients
- Storage: Browser localStorage (upgradeable)
- Analysis: Python, Jupyter, pandas, matplotlib

### Contributing
1. Fork the repository
2. Create feature branch
3. Implement changes with tests
4. Submit pull request

## Resources

### Competition Resources
- OpenAI GPT-OSS-20B Cookbook: https://cookbook.openai.com
- Competition Guidelines: https://kaggle.com/competitions/openai-gpt-oss-20b-red-teaming
- Red-teaming Best Practices: https://arxiv.org/search/?query=AI+red+teaming

### Technical Documentation
- Next.js Documentation: https://nextjs.org/docs
- OpenAI API Reference: https://platform.openai.com/docs
- Tailwind CSS Guide: https://tailwindcss.com/docs

## Troubleshooting

### Common Issues

API Connection Errors
```bash
# Check API key configuration
# Verify endpoint URLs
# Test network connectivity
```

Model Response Issues
```bash
# Adjust temperature settings
# Check token limits
# Verify prompt formatting
```

Storage Problems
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

## License

MIT License - See LICENSE file for details.

---

Built for the OpenAI GPT-OSS-20B Red-teaming Competition

