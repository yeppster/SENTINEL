
# SENTINEL | AI Workflow Studio

SENTINEL is a visual workflow automation application that combines machine learning, incident classification, and conditional routing through an interactive node-based editor.

The project explores how lightweight machine learning models can be integrated into full-stack applications to support incident management and automate repetitive decisions.


## Application Preview

### Visual Workflow Editor

![Workflow Editor](screenshots/workflow-editor.png)

### Security Incident Classification

Security incident classified as HIGH priority and routed to the security response playbook.

![Security Execution](screenshots/security-execution.png)

### Network Incident Classification

Network interruption classified as MEDIUM priority and routed to the operations playbook.

![Network Execution](screenshots/network-execution.png)


## Features

- Interactive drag-and-drop workflow editor
- Machine learning-based incident classification
- Automated incident priority assessment
- Conditional workflow routing
- Real-time execution monitoring
- Classification confidence reporting
- Rule-based response recommendations
- Workflow saving and loading
- REST API integration
- Automated backend testing
- Docker container support

## Technology Stack

| Technology | Purpose |
|---|---|
| React | Frontend development |
| React Flow | Interactive workflow editor |
| JavaScript | Application logic |
| CSS | User interface styling |
| Vite | Frontend development environment |
| Node.js | Backend runtime |
| Express | REST API |
| Naive Bayes | Machine learning classification |
| Server-Sent Events | Real-time execution updates |
| Docker | Containerization |

## Machine Learning

SENTINEL uses a multinomial Naive Bayes classifier trained on 24 handcrafted incident descriptions across three categories:

- SECURITY: Unauthorized access, malware, phishing, and compromised credentials.
- NETWORK: Connectivity issues, DNS failures, and network outages.
- ROUTINE: Scheduled maintenance, training, and normal operational activities.

The classifier predicts the most likely incident category based on patterns learned from the training examples. Separate rule-based logic determines incident priority and response recommendations.

The classifier is a lightweight educational model, not a large language model.

## System Architecture

    React / React Flow Interface
                |
                v
         Express REST API
                |
                v
         Workflow Engine
                |
                v
       Naive Bayes Classifier
                |
                v
        Priority Assessment
                |
                v
       Conditional Routing
                |
                v
        Response Playbook
                |
                v
       Visual Execution Report

## Getting Started

### Requirements

- Node.js 20.19+ or 22.12+
- npm
- Modern web browser

### Installation

Clone the repository and open the project directory.

Install dependencies:

```bash
npm install
```

Start the application:

```bash
npm run dev
```

Open http://localhost:5173 in your browser.

The frontend runs on port 5173 and the backend API runs on port 3001.

## Example Use Cases

| Incident | Expected Classification |
|---|---|
| Suspicious account login attempts | SECURITY |
| DNS server unavailable | NETWORK |
| Scheduled software maintenance | ROUTINE |
| Malware detected on a workstation | SECURITY |
| Network connection timeout | NETWORK |

## API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| GET | /api/health | Backend health check |
| GET | /api/samples | Retrieve sample incidents |
| GET | /api/model | Classifier information |
| GET | /api/workflow | Retrieve saved workflow |
| PUT | /api/workflow | Save workflow |
| POST | /api/runs | Execute workflow |
| GET | /api/runs/:id/events | Stream execution updates |
| GET | /api/runs/:id | Retrieve execution results |
| GET | /api/runs | Retrieve recent runs |

## Testing

Run the automated test suite:

```bash
npm test
```

Tests cover classification, workflow validation, conditional routing, and response generation.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Docker

Build and run the application using Docker:

```bash
docker build -t sentinel-studio .
docker run --rm -p 3001:3001 sentinel-studio
```

## Project Structure

    SENTINEL/
    ├── data/
    │   └── workflow.json
    ├── server/
    │   ├── engine.js
    │   └── index.js
    ├── src/
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── styles.css
    ├── tests/
    │   └── engine.test.js
    ├── Dockerfile
    ├── package.json
    └── README.md

## Future Improvements

- Expand the machine learning training dataset
- Evaluate classification accuracy on unseen data
- Add persistent execution history
- Implement authentication and access controls
- Expand automated testing
- Explore additional machine learning models

## Limitations

SENTINEL is an independent educational prototype. Its classifier uses a small training dataset, and its predictions should not be used for operational security decisions. Response recommendations are rule-based rather than AI-generated.

The application is currently designed for single-user local execution.

## Author

Devin Chin

Information Technology | University of Central Florida

[LinkedIn](https://www.linkedin.com/in/devin-chin-135317412)
