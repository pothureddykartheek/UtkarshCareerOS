# Utkarsh CareerOS
### Discover Your Potential. Design Your Future.

**An AI-Powered Career Intelligence Platform | PromptWars × InTheLoop Buildathon**

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Visit%20CareerOS-0B8F69?style=for-the-badge)](https://utkarsh-careeros.ai.studio/)
[![GitHub](https://img.shields.io/badge/GitHub-Repository-181717?style=for-the-badge&logo=github)](https://github.com/pothureddykartheek/UtkarshCareerOS)

---

## About the Project

Choosing the right career path is one of the most important decisions in a person's life. Yet, students and professionals often face fragmented information, limited personalized guidance, unclear skill requirements and difficulty identifying relevant opportunities.

**Utkarsh CareerOS** is an AI-powered career intelligence platform designed to transform career confusion into a structured and actionable journey.

It brings career discovery, personalized planning, skill development, project building, opportunity exploration and professional growth together in one integrated ecosystem.

CareerOS goes beyond a conventional chatbot by combining personalized AI recommendations with a coordinated multi-agent architecture to support users throughout their career journey.

## The Problem

Career guidance is often fragmented across multiple platforms and resources.

- Students struggle to identify careers aligned with their interests, abilities and educational backgrounds.
- Career pathways and required qualifications are difficult to understand.
- Learning resources and skill-development opportunities are scattered.
- Finding relevant internships, hackathons and scholarships can be challenging.
- Students lack structured guidance for building projects and professional portfolios.
- Career goals evolve, but recommendations often fail to adapt to changing profiles and aspirations.

## Our Solution

Utkarsh CareerOS creates a connected career-development ecosystem through the following journey:

**Discover → Plan → Learn → Build → Explore → Showcase → Apply → Grow**

The platform analyzes user profiles, generates personalized career recommendations and provides actionable guidance through specialized AI agents.

## Eight Core Modules

| # | Module | Key Capabilities |
|---|---|---|
| 01 | Discover Your Career | Career exploration, personalized recommendations, career comparisons and skill-gap identification. |
| 02 | Build Your Career Roadmap | Personalized short-term, medium-term and long-term career pathways. |
| 03 | Learn & Upskill | Skill-development plans and structured learning recommendations. |
| 04 | Build & Showcase | Project recommendations and portfolio-building guidance. |
| 05 | Discover Opportunities | Explore internships, hackathons, scholarships, competitions and workshops. |
| 06 | Professional Identity | Professional branding, profile development and career presentation guidance. |
| 07 | Internships & Jobs | Job and internship exploration with application tracking. |
| 08 | Personal AI Career Agent | AI-powered career assistance and continuous guidance. |

## Multi-Agent AI Architecture

CareerOS uses a coordinated multi-agent architecture in which specialized AI agents contribute different perspectives to a consolidated career assessment.

### Seven Specialist Agents

| Agent | Responsibility |
|---|---|
| Profile Analyst | Analyzes education, interests, strengths and preferences. |
| Career Strategist | Identifies and ranks suitable career directions. |
| Roadmap Architect | Develops structured career pathways and milestones. |
| Skill Development Coach | Identifies skill gaps and recommends learning strategies. |
| Opportunity Scout | Identifies relevant opportunities and their verification status. |
| Professional Identity Coach | Provides professional branding and portfolio guidance. |
| Career Action Planner | Converts recommendations into actionable next steps. |

### Agent Orchestration Workflow

1. Profile Analyst evaluates the user's profile.
2. Career Strategist identifies suitable career directions.
3. Roadmap Architect develops personalized pathways.
4. Skill Development Coach, Opportunity Scout and Professional Identity Coach contribute their analyses.
5. Career Action Planner generates actionable next steps.
6. Report Consolidator combines the outputs into a unified career assessment.

The consolidated assessment is organized into **17 sections**, covering career recommendations, readiness, education pathways, roadmaps, skill gaps, learning, projects, opportunities and action plans.

### Architecture Overview

```text
                 USER
                   |
                   v
          CAREEROS APPLICATION
                   |
          +--------+--------+
          |                 |
          v                 v
       FRONTEND          BACKEND
    React + TypeScript  Node + Express
                            |
                            v
                    AI ORCHESTRATOR
                            |
             +--------------+--------------+
             |              |              |
             v              v              v
        Profile          Career         Roadmap
        Analyst         Strategist      Architect
             |              |              |
             +--------------+--------------+
                            |
             +--------------+--------------+
             |              |              |
             v              v              v
           Skill        Opportunity     Identity
           Coach           Scout         Coach
             |              |              |
             +--------------+--------------+
                            |
                            v
                   Career Action Planner
                            |
                            v
                    REPORT CONSOLIDATOR
                            |
                            v
                 17-SECTION CAREER REPORT
```

## Key Features

- Personalized career discovery and recommendations.
- Seven-agent AI assessment workflow.
- Consolidated 17-section career intelligence report.
- Career roadmap generation.
- Skill-gap analysis and learning recommendations.
- Project and portfolio suggestions.
- Opportunity categorization and verification labels.
- Opportunity bookmarking and application tracking.
- Persistent career-development records.
- AI request timeout, cancellation and retry handling.
- Transparent AI-generated and rule-based fallback indicators.
- PDF career report export.
- Dark and light theme support.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, TypeScript |
| Backend | Node.js, Express |
| Build Tool | Vite |
| AI Integration | Google Gemini |
| AI Architecture | Multi-Agent Orchestration |
| Styling | CSS |
| Data Management | Profile repository abstraction and browser-side persistence |
| Deployment | Google AI Studio |

## Getting Started

### Prerequisites

- Node.js
- npm
- Google Gemini API key

### 1. Clone the Repository

```bash
git clone https://github.com/pothureddykartheek/UtkarshCareerOS.git
```

### 2. Navigate to the Project

```bash
cd UtkarshCareerOS
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env` file in the project root and add your Gemini API key:

```env
GEMINI_API_KEY=your_gemini_api_key
```

**Security:** Never commit your `.env` file, API keys or other sensitive credentials to GitHub. Keep AI provider credentials exclusively on the server side.

### 5. Run the Development Server

```bash
npm run dev
```

### 6. Build for Production

```bash
npm run build
```

### 7. Start the Production Server

```bash
npm start
```

*Note: The commands above assume the corresponding scripts are configured in the project's `package.json`.*

## Responsible AI and Opportunity Transparency

CareerOS aims to make AI-assisted career guidance useful and transparent.

- AI-generated recommendations are intended to support career exploration, not replace independent decision-making.
- Opportunity listings distinguish verified, unverified and illustrative sample information.
- Unverified opportunities are not presented as confirmed active opportunities.
- Illustrative samples are separated from actual listings.
- Users should confirm eligibility, deadlines and application requirements through official sources.
- Fallback responses are distinguished from AI-generated outputs.

## Future Scope

- Integration with verified live internship and job APIs.
- Expanded scholarship and competition databases.
- More comprehensive career assessments.
- Integration with additional learning platforms.
- Personalized career-progress analytics.
- Collaboration with career counsellors and educational institutions.
- Enhanced privacy and scalable deployment.

## Project Information

| Field | Details |
|---|---|
| Project Name | Utkarsh CareerOS |
| Category | Artificial Intelligence / EdTech |
| Project Type | AI-Powered Career Intelligence Platform |
| Event | PromptWars × InTheLoop Buildathon |
| Institution | ACE Engineering College |
| AI Technology | Google Gemini |
| Repository | [UtkarshCareerOS](https://github.com/pothureddykartheek/UtkarshCareerOS) |
| Live Application | [Launch CareerOS](https://utkarsh-careeros.ai.studio/) |

---

### Our Vision

To make personalized career guidance more accessible, connected and actionable by helping individuals understand their potential and take confident steps towards their future.

**Utkarsh CareerOS — Discover Your Potential. Design Your Future.**
