# Agentic Learning Path Builder (Adaptive LMS 2.0) - Blueprint

## 1. Problem Statement

Most Learning Management Systems (LMSs) are static and offer a one-size-fits-all approach. Instructors manually curate content and create assessments, while learners follow a linear path regardless of their background, pace, or goals. This results in suboptimal learning outcomes and inefficient use of instructor time.

We are building an LMS that addresses these challenges by:
- **Adapting** learning paths for each individual in real-time.
- **Automating** content curation and assessment creation.
- **Providing transparency** in its decision-making and continuously improving its effectiveness.

## 2. Target Audience

- **Instructors / Program Managers**: Individuals who will upload syllabi, define learning outcomes, and review/approve AI-generated plans.
- **Learners**: Students or trainees who will benefit from a personalized tutor and a dynamic learning path.
- **Admins**: Personnel responsible for managing organizations, user rosters, permissions, and ensuring compliance.

## 3. Technology Stack

- **Frontend**: React (Next.js or Create React App)
- **Backend**: Django or Flask (REST/GraphQL)
- **Database**:
    - **System-of-Record**: PostgreSQL
    - **Queues/Caching**: Redis
- **Vector Database**: Pinecone, Weaviate, or PGVector for the skills graph and content embeddings.
- **Agents Framework**: LangGraph or CrewAI for orchestrating AI agents.
- **Workers**: Celery or RQ for asynchronous tasks like content ingestion and generation.
- **Storage**: Amazon S3 or Google Cloud Storage for assets.

## 4. Core Concepts

- **Skills Graph**: A directed graph where nodes represent skills and edges represent prerequisites. Each piece of content (lessons, quizzes) is mapped to one or more skills with associated weights.
- **Mastery State**: A probabilistic measure (`p(mastery) ∈ [0,1]`) for each learner and skill, which is updated based on their interactions with the system.
- **Learning Path**: A dynamic, personalized sequence of activities that the system re-plans as it receives new signals about a learner's mastery.

## 5. Agent Roster

1.  **Syllabus Parser Agent**: Extracts learning outcomes from uploaded documents (PDF, CSV, etc.) to seed the Skills Graph.
2.  **Content Ingestion Agent**: Discovers, chunks, embeds, and tags educational resources from various sources (YouTube, open books, etc.).
3.  **Path Planner Agent**: Generates a personalized learning path based on a learner's profile, the skills graph, and any constraints (e.g., deadlines).
4.  **Assessment Author Agent**: Creates quizzes, coding tasks, and rubrics aligned with skills and learning outcomes.
5.  **Simulation Builder Agent**: (Optional) Builds interactive exercises and case studies.
6.  **Tutor Agent**: Monitors progress, explains concepts, suggests next steps, and provides encouragement.
7.  **Evaluator & Calibrator Agent**: A/B tests content, identifies underperforming items, and fine-tunes system parameters.
8.  **Integrity & Citation Agent**: Ensures proper content licensing and citations, and flags potential policy issues.

**Coordinator/Orchestrator**: A LangGraph/LangChain graph will manage the sequence of these agents, including approval steps for instructors.

## 6. Data Model (PostgreSQL)

```sql
-- Courses & structure
CREATE TABLE course (
  id SERIAL PRIMARY KEY,
  org_id INT,
  title TEXT,
  description TEXT,
  owner_id INT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE module (
  id SERIAL PRIMARY KEY,
  course_id INT REFERENCES course(id),
  title TEXT,
  seq INT
);

CREATE TABLE unit (
  id SERIAL PRIMARY KEY,
  module_id INT REFERENCES module(id),
  title TEXT,
  seq INT
);

-- Skills graph
CREATE TABLE skill (
  id SERIAL PRIMARY KEY,
  code TEXT UNIQUE,
  name TEXT,
  description TEXT
);

CREATE TABLE skill_edge (
  source_skill_id INT REFERENCES skill(id),
  target_skill_id INT REFERENCES skill(id),
  weight REAL DEFAULT 1.0,
  PRIMARY KEY (source_skill_id, target_skill_id)
);

-- Content & mapping
CREATE TABLE content_item (
  id SERIAL PRIMARY KEY,
  unit_id INT REFERENCES unit(id),
  type TEXT, -- video, reading, lab, quiz
  title TEXT,
  url TEXT,
  source TEXT,
  meta JSONB
);

CREATE TABLE content_skill_map (
  content_id INT REFERENCES content_item(id),
  skill_id INT REFERENCES skill(id),
  weight REAL DEFAULT 1.0,
  PRIMARY KEY (content_id, skill_id)
);

-- Assessments
CREATE TABLE question (
  id SERIAL PRIMARY KEY,
  content_id INT REFERENCES content_item(id),
  qtype TEXT,
  prompt TEXT,
  meta JSONB
);

CREATE TABLE option (
  id SERIAL PRIMARY KEY,
  question_id INT REFERENCES question(id),
  text TEXT,
  is_correct BOOLEAN DEFAULT FALSE
);

-- Learners
CREATE TABLE learner (
  id SERIAL PRIMARY KEY,
  user_id INT,
  profile JSONB
);

CREATE TABLE mastery (
  learner_id INT REFERENCES learner(id),
  skill_id INT REFERENCES skill(id),
  p_mastery REAL,
  last_update TIMESTAMPTZ,
  PRIMARY KEY (learner_id, skill_id)
);

CREATE TABLE attempt (
  id SERIAL PRIMARY KEY,
  learner_id INT REFERENCES learner(id),
  question_id INT REFERENCES question(id),
  correct BOOLEAN,
  score REAL,
  submitted_at TIMESTAMPTZ DEFAULT NOW()
);

-- Recommendations & path
CREATE TABLE recommendation (
  id SERIAL PRIMARY KEY,
  learner_id INT REFERENCES learner(id),
  content_id INT REFERENCES content_item(id),
  reason TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  status TEXT
);
```

**Vector DB Collections**:
- `skills_embeddings`
- `content_chunks`
- `questions_bank`
- `explanations`

## 7. Algorithmic Core

- **Mastery Update**: A Bayesian Knowledge Tracing (BKT) style model to update `p(mastery)` after each learner interaction.
- **Next-Step Selection**: A multi-armed bandit or planner approach to select the next best activity for a learner, considering factors like expected mastery gain, difficulty, and diversity.
- **Assessment Generation & Calibration**: A/B testing of assessment items to ensure quality and effectiveness.

## 8. Key Workflows

- **Instructor Course Setup**: A guided process for instructors to upload a syllabus, define outcomes, and review AI-generated content and assessments.
- **Learner Onboarding**: A diagnostic quiz to seed initial mastery levels, followed by the presentation of a personalized micro-plan.
- **Real-Time Adaptation**: The system will adjust the learning path in real-time based on learner performance.
- **Instructor Oversight**: Dashboards and tools for instructors to monitor cohort progress and intervene when necessary.

## 9. Frontend Screens

- **Instructor**: Course Builder, Skills Graph Editor, Content Library, Assessment Studio, Cohort Analytics, Item A/B Dashboard.
- **Learner**: Today’s Plan, Unit View (with embedded tutor), Mastery Map, Progress Timeline, Review Queue.
- **Admin**: Organization/Roster Management, Permissions, Integrations, Policy Logs.

## 10. API Endpoints (REST)

- `POST /api/courses`: Create a new course.
- `POST /api/courses/:id/syllabus`: Upload a syllabus to generate a skills graph.
- `POST /api/courses/:id/ingest`: Trigger the content ingestion agent.
- `POST /api/units/:id/generate-quiz`: Trigger the assessment author agent.
- `GET /api/learners/:id/plan`: Retrieve the current personalized plan for a learner.
- `POST /api/attempts`: Submit a learner's attempt at a question.
- `GET /api/learners/:id/mastery`: Retrieve the mastery vector for a learner.
- `POST /api/recommendations/next`: Get the next recommended items from the planner agent.

## 11. Success Metrics

- **Learning Gain**: Change in mastery from pre-assessment to post-assessment.
- **Time-to-Mastery**: The time it takes for a learner to master a skill.
- **Path Efficiency**: The number of skills mastered per hour of learning.
- **Item Quality**: Metrics such as discrimination, reliability, and abandonment rate for assessment items.
- **Intervention Impact**: The uplift in performance after targeted nudges or interventions.

## 12. Security, Privacy, and Compliance

- Isolation of Personally Identifiable Information (PII).
- Recording of content licensing and citations.
- Audit logs for all agent actions and human approvals.
- Optional anonymized telemetry for model improvement.

## 13. Deployment and Operations

- **Services**: API, Workers, Vector service, Web app.
- **Event Bus**: Redis streams for agent orchestration.
- **Observability**: OpenTelemetry for tracing and dashboards for monitoring.
- **Feature Flags**: For gradual rollout of new features and agents.

## 14. Example Walkthrough

**Course**: "Python for Data"
1.  An instructor uploads an outline.
2.  The **Parser Agent** creates a skills graph (e.g., `PY-Syntax`, `Pandas-Frames`).
3.  The **Ingestion Agent** indexes relevant resources.
4.  The **Assessment Author** drafts questions and labs.
5.  A learner's diagnostic shows a weakness in Pandas. The **Tutor Agent** recommends a recap video and an easy lab.
6.  The learner's mastery of Pandas improves, and the **Planner Agent** schedules a more challenging lab.
7.  The **Evaluator Agent** identifies underperforming questions and regenerates them.

## 15. Phased Roadmap

### Phase 1 (MVP)
- Syllabus parsing
- Content ingestion
- Assessment generation
- Basic mastery tracking
- Planner v1
- Tutor chat

### Phase 2
- A/B calibration for assessments
- Spaced repetition
- Instructor guardrails
- Cohort analytics

### Phase 3
- Simulation builder
- Live session scheduling
- Multi-language content and accessibility features

### Phase 4
- Cross-course skill portability
- Career-path recommendations
- Employer-grade competency reports

## 16. Unique Selling Proposition

- **Agentic Orchestration**: This is not just "AI in an LMS." It's a system of coordinated agents with human-in-the-loop approvals.
- **Transparency**: The skills graph and mastery calculations are explainable to stakeholders.
- **Continuous Improvement**: The system continuously calibrates content and re-plans learning paths at an individual level.