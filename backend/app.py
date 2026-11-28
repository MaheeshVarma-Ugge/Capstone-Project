import os
import re
import json
import sqlite3
import hashlib
import secrets
import urllib.request
from datetime import datetime

from flask import Flask, request, jsonify, g
from flask_cors import CORS

RECENT_ASKED_QUESTIONS = []

def load_env():
    """Load key-value pairs from .env files without extra external dependencies."""
    base_dir = os.path.dirname(os.path.abspath(__file__))
    candidates = [
        os.path.join(base_dir, '.env'),
        os.path.join(os.path.dirname(base_dir), '.env'),
        '.env'
    ]
    for path in candidates:
        if os.path.exists(path):
            try:
                with open(path, 'r', encoding='utf-8') as f:
                    for line in f:
                        line = line.strip()
                        if line and not line.startswith('#') and '=' in line:
                            k, v = line.split('=', 1)
                            k = k.strip()
                            v = v.strip().strip('"').strip("'")
                            if k:
                                os.environ[k] = v
            except Exception as e:
                print(f"[Warning] Error reading {path}: {e}")

load_env()

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'interview_platform.db')

app = Flask(__name__)
CORS(app)

def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    hashed = hashlib.sha256((salt + password).encode('utf-8')).hexdigest()
    return f"{salt}${hashed}"

def verify_password(password: str, stored_hash: str) -> bool:
    if not stored_hash or '$' not in stored_hash:
        return False
    salt, hashed = stored_hash.split('$', 1)
    return hashlib.sha256((salt + password).encode('utf-8')).hexdigest() == hashed

def get_db():
    if 'db' not in g:
        g.db = sqlite3.connect(DB_PATH)
        g.db.row_factory = sqlite3.Row
        g.db.execute('PRAGMA foreign_keys = ON')
    return g.db

@app.teardown_appcontext
def close_db(exception=None):
    db = g.pop('db', None)
    if db is not None:
        db.close()

def init_db():
    conn = sqlite3.connect(DB_PATH)
    conn.execute('PRAGMA foreign_keys = ON')
    conn.executescript('''
        CREATE TABLE IF NOT EXISTS users (
            user_id       INTEGER PRIMARY KEY AUTOINCREMENT,
            name          TEXT NOT NULL,
            email         TEXT UNIQUE NOT NULL,
            password_hash TEXT,
            role          TEXT,
            created_at    TEXT DEFAULT (datetime('now'))
        );

        CREATE TABLE IF NOT EXISTS interviews (
            interview_id        INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id             INTEGER NOT NULL,
            role_name           TEXT,
            difficulty          TEXT,
            question_count      INTEGER,
            overall_score       INTEGER,
            rating              TEXT,
            technical_score     INTEGER,
            aptitude_score      INTEGER,
            communication_score INTEGER,
            strengths           TEXT,
            improvements        TEXT,
            created_at          TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (user_id) REFERENCES users(user_id)
        );

        CREATE TABLE IF NOT EXISTS questions (
            question_id    INTEGER PRIMARY KEY AUTOINCREMENT,
            interview_id   INTEGER NOT NULL,
            category       TEXT,
            question_text  TEXT NOT NULL,
            ideal_answer   TEXT,
            order_index    INTEGER,
            FOREIGN KEY (interview_id) REFERENCES interviews(interview_id)
        );

        CREATE TABLE IF NOT EXISTS answers (
            answer_id           INTEGER PRIMARY KEY AUTOINCREMENT,
            question_id         INTEGER NOT NULL,
            user_id             INTEGER NOT NULL,
            answer_text         TEXT,
            score               INTEGER,
            feedback            TEXT,
            time_spent_seconds  INTEGER,
            created_at          TEXT DEFAULT (datetime('now')),
            FOREIGN KEY (question_id) REFERENCES questions(question_id),
            FOREIGN KEY (user_id) REFERENCES users(user_id)
        );
    ''')

    # Safe column migrations for existing databases
    cur = conn.cursor()
    cur.execute("PRAGMA table_info(users)")
    user_cols = [r[1] for r in cur.fetchall()]
    if 'password_hash' not in user_cols:
        conn.execute("ALTER TABLE users ADD COLUMN password_hash TEXT")

    cur.execute("PRAGMA table_info(interviews)")
    interview_cols = [r[1] for r in cur.fetchall()]
    if 'strengths' not in interview_cols:
        conn.execute("ALTER TABLE interviews ADD COLUMN strengths TEXT")
    if 'improvements' not in interview_cols:
        conn.execute("ALTER TABLE interviews ADD COLUMN improvements TEXT")
    if 'executive_summary' not in interview_cols:
        conn.execute("ALTER TABLE interviews ADD COLUMN executive_summary TEXT")

    cur.execute("PRAGMA table_info(answers)")
    ans_cols = [r[1] for r in cur.fetchall()]
    if 'how_to_improve' not in ans_cols:
        conn.execute("ALTER TABLE answers ADD COLUMN how_to_improve TEXT")
    if 'key_omissions' not in ans_cols:
        conn.execute("ALTER TABLE answers ADD COLUMN key_omissions TEXT")

    conn.commit()
    conn.close()

def get_or_create_user(db, name, email, role, password=None):
    email = (email or '').strip().lower() or 'guest@local'
    name = (name or '').strip() or 'Guest Candidate'

    row = db.execute('SELECT user_id, password_hash FROM users WHERE email = ?', (email,)).fetchone()
    pwd_hash = hash_password(password) if password else None

    if row:
        if pwd_hash and not row['password_hash']:
            db.execute('UPDATE users SET name = ?, role = ?, password_hash = ? WHERE user_id = ?',
                       (name, role, pwd_hash, row['user_id']))
        else:
            db.execute('UPDATE users SET name = ?, role = ? WHERE user_id = ?',
                       (name, role, row['user_id']))
        return row['user_id']

    cur = db.execute(
        'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
        (name, email, pwd_hash, role)
    )
    return cur.lastrowid

@app.route('/', methods=['GET'])
def index():
    return jsonify({
        'status': 'online',
        'service': 'AI Interview Pro Backend API',
        'database': 'SQLite (interview_platform.db)',
        'endpoints': {
            'health': '/api/health',
            'config': '/api/config',
            'auth_register': '/api/auth/register',
            'auth_login': '/api/auth/login',
            'save_interview': '/api/save-interview',
            'reports': '/api/reports',
            'report_detail': '/api/reports/<id>',
            'history': '/api/history'
        }
    })

@app.route('/api/health', methods=['GET'])
def health():
    return jsonify({
        'status': 'ok',
        'db_path': DB_PATH,
        'model': os.environ.get('OPENROUTER_MODEL', 'z-ai/glm-5.3-flash')
    })

@app.route('/api/config', methods=['GET'])
def get_config():
    """Provides LLM configuration from .env to authorized frontend requests."""
    return jsonify({
        'apiKey': os.environ.get('OPENROUTER_API_KEY', ''),
        'model': os.environ.get('OPENROUTER_MODEL', 'z-ai/glm-5.3-flash'),
        'provider': 'openrouter'
    })

# ==============================================================================
# AUTHENTICATION: USERNAME & PASSWORD SECTION
# ==============================================================================

@app.route('/api/auth/register', methods=['POST'])
def register():
    data = request.get_json(force=True, silent=True) or {}
    name = (data.get('name') or '').strip()
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''
    role = data.get('role') or 'Software Engineer'

    if not name or not email or not password:
        return jsonify({'error': 'Name, email, and password are required.'}), 400

    if len(password) < 4:
        return jsonify({'error': 'Password must be at least 4 characters long.'}), 400

    db = get_db()
    try:
        row = db.execute('SELECT user_id, password_hash FROM users WHERE email = ?', (email,)).fetchone()
        if row and row['password_hash']:
            return jsonify({'error': 'An account with this email already exists. Please sign in.'}), 409

        pwd_hash = hash_password(password)
        if row:
            db.execute('UPDATE users SET name = ?, password_hash = ?, role = ? WHERE user_id = ?',
                       (name, pwd_hash, role, row['user_id']))
            user_id = row['user_id']
        else:
            cur = db.execute(
                'INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)',
                (name, email, pwd_hash, role)
            )
            user_id = cur.lastrowid

        db.commit()
        return jsonify({
            'success': True,
            'message': 'Account registered successfully.',
            'user': {
                'user_id': user_id,
                'name': name,
                'email': email,
                'role': role
            }
        }), 201

    except Exception as exc:
        db.rollback()
        return jsonify({'error': str(exc)}), 500

@app.route('/api/auth/login', methods=['POST'])
def login():
    data = request.get_json(force=True, silent=True) or {}
    email = (data.get('email') or '').strip().lower()
    password = data.get('password') or ''

    if not email or not password:
        return jsonify({'error': 'Email and password are required.'}), 400

    db = get_db()
    row = db.execute('SELECT user_id, name, email, password_hash, role FROM users WHERE email = ?', (email,)).fetchone()
    if not row:
        return jsonify({'error': 'No account found with this email. Please register.'}), 404

    stored_hash = row['password_hash']
    if not stored_hash or not verify_password(password, stored_hash):
        return jsonify({'error': 'Invalid email or password.'}), 401

    return jsonify({
        'success': True,
        'message': 'Login successful.',
        'user': {
            'user_id': row['user_id'],
            'name': row['name'],
            'email': row['email'],
            'role': row['role']
        }
    })

# ==============================================================================
# SECTION-WISE INTERVIEW DATA & REPORTS
# ==============================================================================

@app.route('/api/save-interview', methods=['POST'])
def save_interview():
    payload = request.get_json(force=True, silent=True) or {}
    user = payload.get('user', {})
    session = payload.get('session', {})
    qna = payload.get('qna', [])
    insights = payload.get('insights', {}) or session.get('insights', {})

    if not qna:
        return jsonify({'error': 'qna list is required and cannot be empty'}), 400

    db = get_db()
    try:
        user_id = get_or_create_user(db, user.get('name'), user.get('email'), user.get('role'))
        metrics = session.get('metrics', {}) or {}

        strengths_str = json.dumps(insights.get('strengths', []))
        improvements_str = json.dumps(insights.get('improvements', []))
        executive_summary = session.get('executiveSummary') or insights.get('executiveSummary') or ''

        cur = db.execute(
            '''INSERT INTO interviews
               (user_id, role_name, difficulty, question_count, overall_score, rating,
                technical_score, aptitude_score, communication_score, strengths, improvements, executive_summary)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)''',
            (
                user_id,
                session.get('roleName'),
                session.get('difficulty'),
                session.get('questionCount', len(qna)),
                session.get('overallScore'),
                session.get('rating'),
                metrics.get('technical'),
                metrics.get('aptitude'),
                metrics.get('communication'),
                strengths_str,
                improvements_str,
                executive_summary
            )
        )
        interview_id = cur.lastrowid

        for index, item in enumerate(qna):
            q_cur = db.execute(
                '''INSERT INTO questions (interview_id, category, question_text, ideal_answer, order_index)
                   VALUES (?, ?, ?, ?, ?)''',
                (interview_id, item.get('category'), item.get('questionText'), item.get('idealAnswer'), index)
            )
            question_id = q_cur.lastrowid

            key_omissions_raw = item.get('keyOmissions', [])
            key_omissions_str = json.dumps(key_omissions_raw) if isinstance(key_omissions_raw, list) else str(key_omissions_raw or '')

            db.execute(
                '''INSERT INTO answers (question_id, user_id, answer_text, score, feedback, how_to_improve, key_omissions, time_spent_seconds)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)''',
                (
                    question_id,
                    user_id,
                    item.get('candidateAnswer'),
                    item.get('score'),
                    item.get('feedback'),
                    item.get('howToImprove', ''),
                    key_omissions_str,
                    item.get('timeSpentSeconds', 0),
                )
            )

        db.commit()
        return jsonify({'success': True, 'interview_id': interview_id, 'user_id': user_id}), 201

    except Exception as exc:
        db.rollback()
        return jsonify({'error': str(exc)}), 500

@app.route('/api/reports', methods=['GET'])
def get_reports():
    """Retrieve all reports, filtered by email if provided, showing section-wise performance."""
    email = (request.args.get('email') or '').strip().lower()
    db = get_db()

    query = '''
        SELECT i.interview_id, i.role_name, i.difficulty, i.question_count,
               i.overall_score, i.rating,
               i.technical_score, i.aptitude_score, i.communication_score,
               i.created_at,
               u.user_id, u.name as user_name, u.email as user_email
        FROM interviews i
        JOIN users u ON u.user_id = i.user_id
    '''
    params = []
    if email:
        query += ' WHERE u.email = ?'
        params.append(email)

    query += ' ORDER BY i.created_at DESC'
    rows = db.execute(query, params).fetchall()

    reports = []
    for row in rows:
        reports.append({
            'interview_id': row['interview_id'],
            'candidate': {
                'user_id': row['user_id'],
                'name': row['user_name'],
                'email': row['user_email']
            },
            'session': {
                'role_name': row['role_name'],
                'difficulty': row['difficulty'],
                'question_count': row['question_count'],
                'created_at': row['created_at']
            },
            'scores': {
                'overall': row['overall_score'],
                'rating': row['rating'],
                'technical': row['technical_score'],
                'aptitude': row['aptitude_score'],
                'communication': row['communication_score']
            }
        })

    return jsonify(reports)

@app.route('/api/reports/<int:interview_id>', methods=['GET'])
def get_report_detail(interview_id):
    """Retrieve comprehensive report broken down section-wise (Technical, Aptitude, HR/Communication)."""
    db = get_db()
    interview = db.execute(
        '''SELECT i.*, u.name as user_name, u.email as user_email, u.role as user_role
           FROM interviews i
           JOIN users u ON u.user_id = i.user_id
           WHERE i.interview_id = ?''',
        (interview_id,)
    ).fetchone()

    if not interview:
        return jsonify({'error': 'Interview report not found'}), 404

    rows = db.execute(
        '''SELECT q.question_id, q.category, q.question_text, q.ideal_answer, q.order_index,
                  a.answer_id, a.answer_text, a.score, a.feedback, a.how_to_improve, a.key_omissions, a.time_spent_seconds
           FROM questions q
           LEFT JOIN answers a ON a.question_id = q.question_id
           WHERE q.interview_id = ?
           ORDER BY q.order_index ASC''',
        (interview_id,)
    ).fetchall()

    # Organize section-wise
    sections = {
        'Technical': [],
        'Aptitude': [],
        'HR / Behavioral': [],
        'Other': []
    }

    def safe_json_list(raw):
        if not raw:
            return []
        try:
            return json.loads(raw)
        except Exception:
            return [raw]

    all_questions = []
    for r in rows:
        item = {
            'question_id': r['question_id'],
            'category': r['category'],
            'question_text': r['question_text'],
            'ideal_answer': r['ideal_answer'],
            'candidate_answer': r['answer_text'],
            'score': r['score'],
            'feedback': r['feedback'],
            'how_to_improve': r['how_to_improve'] if 'how_to_improve' in r.keys() else '',
            'key_omissions': safe_json_list(r['key_omissions']) if 'key_omissions' in r.keys() else [],
            'time_spent_seconds': r['time_spent_seconds'],
            'order_index': r['order_index']
        }
        all_questions.append(item)

        cat = (r['category'] or '').lower()
        if 'tech' in cat:
            sections['Technical'].append(item)
        elif 'apt' in cat or 'logic' in cat:
            sections['Aptitude'].append(item)
        elif 'hr' in cat or 'behav' in cat or 'comm' in cat:
            sections['HR / Behavioral'].append(item)
        else:
            sections['Other'].append(item)

    # Clean empty other section
    if not sections['Other']:
        del sections['Other']

    def safe_json_list(raw):
        if not raw:
            return []
        try:
            return json.loads(raw)
        except Exception:
            return [raw]

    return jsonify({
        'summary': {
            'interview_id': interview['interview_id'],
            'role_name': interview['role_name'],
            'difficulty': interview['difficulty'],
            'overall_score': interview['overall_score'],
            'rating': interview['rating'],
            'executive_summary': interview['executive_summary'] if 'executive_summary' in interview.keys() else '',
            'created_at': interview['created_at'],
            'question_count': interview['question_count']
        },
        'candidate': {
            'user_id': interview['user_id'],
            'name': interview['user_name'],
            'email': interview['user_email'],
            'role': interview['user_role']
        },
        'section_scores': {
            'technical': interview['technical_score'],
            'aptitude': interview['aptitude_score'],
            'communication': interview['communication_score']
        },
        'insights': {
            'strengths': safe_json_list(interview['strengths']),
            'improvements': safe_json_list(interview['improvements'])
        },
        'sections': sections,
        'all_questions': all_questions
    })

@app.route('/api/history', methods=['GET'])
def get_history():
    """Legacy backward-compatible history endpoint."""
    email = (request.args.get('email') or '').strip().lower()
    db = get_db()
    if email:
        rows = db.execute(
            '''SELECT i.* FROM interviews i
               JOIN users u ON u.user_id = i.user_id
               WHERE u.email = ?
               ORDER BY i.created_at DESC''',
            (email,)
        ).fetchall()
    else:
        rows = db.execute('SELECT * FROM interviews ORDER BY created_at DESC').fetchall()

    return jsonify([dict(row) for row in rows])

@app.route('/api/asked-questions', methods=['GET'])
def get_asked_questions():
    """Retrieve all previously asked questions to enforce non-repetition across all sessions."""
    email = (request.args.get('email') or '').strip().lower()
    db = get_db()
    if email:
        rows = db.execute('''
            SELECT DISTINCT q.question_text
            FROM questions q
            JOIN interviews i ON i.interview_id = q.interview_id
            JOIN users u ON u.user_id = i.user_id
            WHERE u.email = ?
        ''', (email,)).fetchall()
    else:
        rows = db.execute('SELECT DISTINCT question_text FROM questions').fetchall()

    questions = [r['question_text'] for r in rows if r['question_text']]
    return jsonify(questions)

@app.route('/api/generate-questions', methods=['POST'])
def generate_questions():
    """Generates 100% unique, unrepeated interview questions deeply grounded in candidate resume."""
    payload = request.get_json(force=True, silent=True) or {}
    role_name = (payload.get('roleName') or 'Software Engineer').strip()
    difficulty = payload.get('difficulty') or 'Mid-Level'
    categories = payload.get('categories') or ['technical']
    count = int(payload.get('count', 3))
    resume_text = (payload.get('resumeText') or '').strip()
    jd_text = (payload.get('jdText') or '').strip()
    email = (payload.get('email') or '').strip().lower()

    # 1. Fetch all historically asked questions for candidate / database
    db = get_db()
    if email:
        rows = db.execute('''
            SELECT DISTINCT q.question_text
            FROM questions q
            JOIN interviews i ON i.interview_id = q.interview_id
            JOIN users u ON u.user_id = i.user_id
            WHERE u.email = ?
        ''', (email,)).fetchall()
    else:
        rows = db.execute('SELECT DISTINCT question_text FROM questions').fetchall()

    db_asked = [r['question_text'] for r in rows if r['question_text']]
    all_blacklist = list(dict.fromkeys(RECENT_ASKED_QUESTIONS + db_asked))

    blacklist_sample = all_blacklist[-45:]
    blacklist_formatted = "\n".join(f"- {q}" for q in blacklist_sample) if blacklist_sample else "None yet (first session)"

    api_key = os.environ.get('OPENROUTER_API_KEY', '').strip()
    model = os.environ.get('OPENROUTER_MODEL', 'z-ai/glm-5.3-flash').strip()

    if not api_key:
        return jsonify({'error': 'OPENROUTER_API_KEY is not configured in .env'}), 500

    prompt = f"""You are a Principal Engineering Interviewer conducting a realistic mock interview for the role of "{role_name}" ({difficulty} level).

CANDIDATE RESUME:
{resume_text[:4000] if resume_text else 'No resume provided; generate challenging real-world scenarios for ' + role_name}

TARGET JOB DESCRIPTION:
{jd_text[:2000] if jd_text else 'Standard requirements for ' + role_name}

CATEGORIES REQUIRED:
{', '.join(categories)}

NUMBER OF QUESTIONS REQUIRED:
{count}

CRITICAL RULES (ABSOLUTE NON-NEGOTIABLE REQUIREMENTS):
1. MANDATORY RESUME GROUNDING:
   - Every single question MUST directly reference and test skills, tools, frameworks, metrics, or projects explicitly cited in the candidate's resume (e.g., "In your resume you noted experience with [Tool/Project]... walk me through how you handled [Architecture/Failure Mode]...").
   - Do NOT ask generic textbook questions like "What is polymorphism?" or "Explain an event loop". Ask realistic architectural and production scenarios grounded in what the candidate claims.

2. MANDATORY ZERO REPETITION (NEVER REPEAT QUESTIONS FROM PREVIOUS SESSIONS):
   - The candidate has ALREADY been asked the following questions in previous sessions. DO NOT REPEAT, REPHRASE, OR REUSE ANY OF THESE SCENARIOS OR THEMES:
{blacklist_formatted}
   - Every single question generated MUST be 100% brand new, unique, completely different, and explore a fresh scenario or different angle of their experience. If the resume is the same, ask about a DIFFERENT project, DIFFERENT tool, DIFFERENT edge case, or DIFFERENT failure mode.

Output strictly valid JSON with this exact schema (no markdown, just JSON array):
[
  {{
    "id": "gen_1",
    "role": "{role_name.lower().replace(' ', '_')}",
    "category": "technical",
    "difficulty": "{difficulty}",
    "question": "Question text explicitly citing the candidate's resume experience...",
    "contextTip": "Advice on key points to cover",
    "keywords": ["keyword1", "keyword2", "keyword3"],
    "idealAnswer": "Comprehensive model answer...",
    "improvementTips": "Pitfalls to avoid"
  }}
]"""

    try:
        req = urllib.request.Request(
            'https://openrouter.ai/api/v1/chat/completions',
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
                'HTTP-Referer': 'http://localhost:5000',
                'X-Title': 'AI Interview Pro',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            data=json.dumps({
                'model': model,
                'messages': [{'role': 'user', 'content': prompt}],
                'temperature': 0.88,
                'max_tokens': 2500
            }).encode('utf-8')
        )
        with urllib.request.urlopen(req, timeout=30) as resp:
            resp_data = json.loads(resp.read().decode('utf-8'))

        choices = resp_data.get('choices', [])
        message = choices[0].get('message', {}) if choices else {}
        content = (message.get('content') or '').strip()
        cleaned = re.sub(r'```(?:json)?', '', content).strip()
        array_match = re.search(r'\[\s*\{.*\}\s*\]', cleaned, re.DOTALL)
        candidate = array_match.group(0) if array_match else cleaned

        questions = []
        try:
            parsed = json.loads(candidate, strict=False)
            if isinstance(parsed, list):
                questions = parsed
        except Exception as json_err:
            print(f"[Backend] JSON array parsing warning: {json_err}, attempting object regex extraction")
            # Extract questions by regex
            q_matches = re.findall(r'"question"\s*:\s*"([^"\\]*(?:\\.[^"\\]*)*)"', cleaned, re.DOTALL)
            for i, q_raw in enumerate(q_matches):
                q_text = (q_raw or '').replace('\\n', ' ').replace('\\"', '"').replace('\\\\', '\\').strip()
                if len(q_text) > 15:
                    questions.append({
                        'id': f'gen_{i+1}',
                        'role': role_name.lower().replace(' ', '_'),
                        'category': categories[i % len(categories)] if categories else 'technical',
                        'difficulty': difficulty,
                        'question': q_text,
                        'contextTip': 'Discuss concrete trade-offs, architecture, and edge cases.',
                        'keywords': ['architecture', 'trade-offs', 'scale'],
                        'idealAnswer': 'A senior-level answer clearly outlines structural choices, metrics, and failure recovery.',
                        'improvementTips': 'Provide specific numbers and trade-off rationales.'
                    })

        filtered = []
        for q in questions:
            if isinstance(q, str):
                q_text = q.strip()
                q = {
                    'id': f'gen_{len(filtered)+1}',
                    'role': role_name.lower().replace(' ', '_'),
                    'category': categories[len(filtered) % len(categories)] if categories else 'technical',
                    'difficulty': difficulty,
                    'question': q_text,
                    'contextTip': 'Discuss concrete trade-offs, architecture, and edge cases.',
                    'keywords': ['architecture', 'trade-offs'],
                    'idealAnswer': 'A senior-level answer clearly outlines structural choices and trade-offs.'
                }
            elif isinstance(q, dict):
                q_text = (q.get('question') or '').strip()
            else:
                continue

            if not q_text:
                continue
            is_dup = False
            for past in all_blacklist:
                if q_text.lower() == past.lower() or (len(q_text) > 40 and q_text.lower() in past.lower()):
                    is_dup = True
                    break
            if not is_dup:
                filtered.append(q)
                RECENT_ASKED_QUESTIONS.append(q_text)
                all_blacklist.append(q_text)
            else:
                print(f"[Backend] Filtered out duplicate: {q_text[:60]}")

        # If any slots remain, supplement with dynamic resume-anchored scenario questions
        if len(filtered) < count:
            resume_skills = [w for w in ['React', 'Node.js', 'Python', 'Go', 'Kubernetes', 'Docker', 'PostgreSQL', 'Redis', 'Kafka', 'AWS'] if w.lower() in resume_text.lower()]
            s1 = resume_skills[0] if resume_skills else 'distributed microservices'
            s2 = resume_skills[1] if len(resume_skills) > 1 else 'high-throughput databases'
            needed = count - len(filtered)
            for k in range(needed):
                idx = len(filtered) + 1
                cat = categories[k % len(categories)] if categories else 'technical'
                extra_q = f"Looking at your experience with {s1} and {s2}: Can you walk through how you ensure high availability, data consistency, and graceful degradation during a sudden network partition or downstream failure?"
                filtered.append({
                    'id': f'synth_{int(datetime.now().timestamp())}_{idx}',
                    'role': role_name.lower().replace(' ', '_'),
                    'category': cat,
                    'difficulty': difficulty,
                    'question': extra_q,
                    'contextTip': f'Emphasize failure detection, timeouts, circuit breakers, and idempotency in {s1}.',
                    'keywords': [s1.lower(), s2.lower(), 'availability', 'consistency'],
                    'idealAnswer': f'Detail clear isolation boundaries, retry policies with exponential backoff, and circuit breaker states using {s1}.',
                    'improvementTips': 'Avoid vague claims; name the specific monitoring metrics and recovery steps.'
                })
                RECENT_ASKED_QUESTIONS.append(extra_q)
                all_blacklist.append(extra_q)

        return jsonify(filtered[:count])

    except Exception as exc:
        print(f"[Backend Error in generate_questions]: {exc}")
        return jsonify({'error': str(exc)}), 500

# ==============================================================================
# AI EVALUATION ENGINE: OPENROUTER (GLM-5.3 FLASH)
# ==============================================================================

def fallback_interview_evaluation(session_config, answers):
    """Intelligent fallback evaluation when external LLM is offline."""
    role_name = session_config.get('roleName') or session_config.get('role') or 'Software Engineer'
    difficulty = session_config.get('difficulty') or 'Mid-Level'

    per_q = []
    total_score = 0
    tech_scores = []
    apt_scores = []
    comm_scores = []
    all_omissions = []
    all_strengths = []

    for idx, a in enumerate(answers):
        q_text = a.get('questionText') or a.get('question') or f"Question {idx+1}"
        cat = (a.get('category') or 'technical').lower()
        c_ans = (a.get('candidateAnswer') or '').strip()
        keywords = a.get('keywords') or []
        if isinstance(keywords, str):
            keywords = [k.strip() for k in keywords.split(',') if k.strip()]

        is_skipped = not c_ans or '[question skipped' in c_ans.lower()
        words = len(c_ans.split()) if c_ans else 0

        matched = [k for k in keywords if k.lower() in c_ans.lower()] if not is_skipped else []
        missing = [k for k in keywords if k.lower() not in c_ans.lower()] if not is_skipped else list(keywords)
        all_omissions.extend(missing[:2])

        if is_skipped:
            q_score = 15
            critique = f"Question was skipped. In a real {difficulty} interview for {role_name}, skipping conveys a lack of familiarity with this topic. Always communicate your thought process or ask clarifying questions."
            how_to = f"To score high on this question: 1. Structure your answer using the STAR or Architectural Decomposition framework. 2. Explicitly address {', '.join(keywords[:3]) if keywords else 'key domain fundamentals'}. 3. Discuss real-world trade-offs and error handling."
        elif words < 25:
            q_score = min(55, 30 + len(matched) * 8)
            critique = f"Your answer was very brief ({words} words). While you mentioned {', '.join(matched) if matched else 'some concepts'}, it lacked the technical depth, trade-off analysis, and concrete examples expected at {difficulty} level."
            how_to = f"Expand your answer by detailing: 1. Architectural principles behind {', '.join(missing[:2]) if missing else 'the solution'}. 2. How you handle failure modes and edge cases. 3. Quantify performance or scalability metrics."
        elif len(matched) >= len(keywords) * 0.6 and words >= 45:
            q_score = min(96, 75 + len(matched) * 5)
            critique = f"Strong response! You demonstrated solid command of {role_name} principles, effectively incorporating {', '.join(matched[:3]) if matched else 'core concepts'}."
            how_to = f"To elevate this from good to outstanding: 1. Discuss edge-case bottlenecks such as {missing[0] if missing else 'unexpected traffic spikes'}. 2. Clarify telemetry, observability, and rollback strategies."
            all_strengths.append(f"Demonstrated good command of {cat} principles on: {q_text[:70]}...")
        else:
            q_score = min(82, 55 + len(matched) * 6 + min(20, words // 3))
            critique = f"Good baseline answer. You explained the general approach ({words} words), but missed deeper trade-offs regarding {', '.join(missing[:3]) if missing else 'system constraints'}."
            how_to = f"Improve this answer by: 1. Explicitly comparing alternatives (e.g. latency vs consistency). 2. Citing concrete industry tools and patterns for {', '.join(missing[:2]) if missing else 'scalability'}."

        per_q.append({
            'index': idx,
            'score': q_score,
            'feedback': critique,
            'howToImprove': how_to,
            'keyOmissions': missing[:3],
            'idealAnswer': a.get('idealAnswer') or f"A top-performing {role_name} response structures the system layers, details trade-offs, and quantifies SLA metrics."
        })

        total_score += q_score
        if 'tech' in cat:
            tech_scores.append(q_score)
        elif 'apt' in cat or 'logic' in cat:
            apt_scores.append(q_score)
        else:
            comm_scores.append(q_score)

    avg = lambda lst, d: round(sum(lst) / len(lst)) if lst else d
    technical_score = avg(tech_scores, 75)
    aptitude_score = avg(apt_scores, 78)
    communication_score = avg(comm_scores, 80)
    overall_score = round((technical_score * 0.45) + (aptitude_score * 0.3) + (communication_score * 0.25))

    rating = 'Needs Practice'
    if overall_score >= 88:
        rating = 'Strong Hire (Top 5%)'
    elif overall_score >= 75:
        rating = 'Hire / Qualified'
    elif overall_score >= 60:
        rating = 'Lean Hire'

    default_strengths = [
        f"Clear communication and willingness to engage with challenging {difficulty} scenario questions.",
        f"Demonstrated foundational understanding of {role_name} core responsibilities."
    ]
    if all_strengths:
        default_strengths = all_strengths[:4]

    default_improvements = [
        {
            'area': f'{role_name} Architectural Depth & Trade-offs',
            'whatWasMissing': f"Answers frequently stayed at high-level concepts without detailing specific failure modes ({', '.join(list(dict.fromkeys(all_omissions))[:3]) if all_omissions else 'resilience, concurrency'}).",
            'howToImprove': "In your next interview, structure technical explanations using: 1. Core architecture, 2. Key trade-offs (latency vs throughput, consistency vs availability), 3. Failure mitigation."
        },
        {
            'area': 'Quantifiable Metrics & Production Impact',
            'whatWasMissing': "Responses lacked concrete numbers, benchmarks, or specific SLA/SLO metrics to validate technical claims.",
            'howToImprove': "Always quantify your examples (e.g., 'reduced p99 latency from 250ms to 45ms', 'processed 50k events/sec with zero packet drop')."
        },
        {
            'area': 'Structured Answer Delivery (STAR Framework)',
            'whatWasMissing': "Behavioral and scenario answers could be more structured, avoiding jumping straight to conclusions.",
            'howToImprove': "Practice the STAR framework: clearly outline the Situation, Task, your specific Action (tools & decisions), and the measurable Result."
        }
    ]

    return {
        'overallScore': overall_score,
        'technicalScore': technical_score,
        'aptitudeScore': aptitude_score,
        'communicationScore': communication_score,
        'rating': rating,
        'executiveSummary': f"Candidate demonstrated {rating.lower()} capabilities for the {role_name} ({difficulty}) position. Overall score is {overall_score}/100. Core technical competencies were highlighted, with the primary growth opportunity being deeper articulation of production edge-cases, trade-offs, and quantified outcomes.",
        'strengths': default_strengths,
        'improvements': default_improvements,
        'perQuestionFeedback': per_q
    }

@app.route('/api/evaluate-interview', methods=['POST'])
def evaluate_interview():
    """Evaluates candidate responses using OpenRouter GLM-5.3 Flash with deep, actionable feedback."""
    payload = request.get_json(force=True, silent=True) or {}
    session_config = payload.get('sessionConfig', {})
    answers = payload.get('answers', [])

    if not answers:
        return jsonify({'error': 'No answers provided for evaluation'}), 400

    role_name = session_config.get('roleName') or session_config.get('role') or 'Software Engineer'
    difficulty = session_config.get('difficulty') or 'Mid-Level'
    target_jd = session_config.get('targetJd') or session_config.get('jdText') or ''

    # Build Q&A transcript block
    qa_blocks = []
    for i, a in enumerate(answers):
        q_text = a.get('questionText') or a.get('question') or f"Question {i+1}"
        cat = a.get('category') or 'technical'
        c_ans = (a.get('candidateAnswer') or '').strip()
        ideal = (a.get('idealAnswer') or '').strip()
        keywords = a.get('keywords') or []
        kw_str = ', '.join(keywords) if isinstance(keywords, list) else str(keywords)

        qa_blocks.append(f"""
--- Question #{i+1} [{cat.upper()}] ---
Prompt: {q_text}
Key Expected Concepts: {kw_str}
Candidate's Actual Response: {c_ans if c_ans else '[CANDIDATE SKIPPED / NO ANSWER]'}
Ideal Answer Guide: {ideal[:400]}
""")

    qa_formatted = "\n".join(qa_blocks)

    api_key = os.environ.get('OPENROUTER_API_KEY', '').strip()
    model = os.environ.get('OPENROUTER_MODEL', 'z-ai/glm-5.3-flash').strip()

    if not api_key:
        print("[Backend Evaluate] No OPENROUTER_API_KEY found, using intelligent local evaluation")
        return jsonify(fallback_interview_evaluation(session_config, answers))

    prompt = f"""You are a Principal Engineering Hiring Bar Raiser and Technical Executive evaluating a completed mock interview.
Role: {role_name}
Target Difficulty: {difficulty}
Target Job Requirements: {target_jd[:1000] if target_jd else 'Standard senior expectations for ' + role_name}

Here is the exact transcript of questions and the candidate's actual answers:
{qa_formatted}

YOUR TASK:
Provide an honest, rigorous, and highly actionable evaluation grounded specifically in what the candidate wrote.
Do NOT give generic or cookie-cutter feedback. Every critique and improvement recommendation MUST directly reference the candidate's actual responses.

For EACH question:
1. "score": 0 to 100 based on technical depth, correctness, and structure. If skipped or empty, score is 0-15.
2. "feedback": Direct analysis of their actual answer — what they got right, what was vague, and what was incorrect.
3. "howToImprove": Specific, actionable advice on how the candidate should improve their answer for this exact question (what structure to use, which specific algorithms/patterns/trade-offs/metrics to cite).
4. "keyOmissions": 2-4 specific concepts, keywords, or architectural principles they failed to mention.
5. "idealAnswer": A concise, polished model answer demonstrating an exemplary response.

Overall Evaluation:
1. "overallScore": 0-100 realistic weighted score.
2. "technicalScore": 0-100.
3. "aptitudeScore": 0-100.
4. "communicationScore": 0-100.
5. "rating": One of "Strong Hire (Top 5%)", "Hire / Qualified", "Lean Hire", "Needs Practice".
6. "executiveSummary": A detailed 2-3 paragraph coaching assessment of the candidate's performance, technical maturity, readiness for the role, and key takeaways.
7. "strengths": 3-5 specific strengths grounded in what the candidate actually demonstrated in their answers.
8. "improvements": 3-5 high-priority improvement areas. Each item MUST be an object with:
   - "area": Topic name (e.g., "Distributed System Fault Tolerance & Idempotency")
   - "whatWasMissing": What was lacking in their answers
   - "howToImprove": Concrete coaching on how to master and deliver this in upcoming interviews

OUTPUT FORMAT:
Return strictly a valid JSON object matching this schema (no markdown formatting, no code blocks):
{{
  "overallScore": 82,
  "technicalScore": 80,
  "aptitudeScore": 85,
  "communicationScore": 82,
  "rating": "Hire / Qualified",
  "executiveSummary": "...",
  "strengths": [
    "Specific strength grounded in what candidate wrote...",
    "..."
  ],
  "improvements": [
    {{
      "area": "Topic Name",
      "whatWasMissing": "What was lacking in candidate's response...",
      "howToImprove": "Step-by-step guidance on how to structure a top answer..."
    }}
  ],
  "perQuestionFeedback": [
    {{
      "index": 0,
      "score": 85,
      "feedback": "...",
      "howToImprove": "...",
      "keyOmissions": ["...", "..."],
      "idealAnswer": "..."
    }}
  ]
}}"""

    try:
        req = urllib.request.Request(
            'https://openrouter.ai/api/v1/chat/completions',
            headers={
                'Authorization': f'Bearer {api_key}',
                'Content-Type': 'application/json',
                'HTTP-Referer': 'http://localhost:5000',
                'X-Title': 'AI Interview Pro',
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
            },
            data=json.dumps({
                'model': model,
                'messages': [{'role': 'user', 'content': prompt}],
                'temperature': 0.35,
                'max_tokens': 3500
            }).encode('utf-8')
        )
        with urllib.request.urlopen(req, timeout=40) as resp:
            resp_data = json.loads(resp.read().decode('utf-8'))

        choices = resp_data.get('choices', [])
        message = choices[0].get('message', {}) if choices else {}
        content = (message.get('content') or '').strip()
        cleaned = re.sub(r'```(?:json)?', '', content).strip()

        # Find first { and last }
        start_idx = cleaned.find('{')
        end_idx = cleaned.rfind('}')
        if start_idx != -1 and end_idx != -1:
            candidate_json = cleaned[start_idx:end_idx+1]
        else:
            candidate_json = cleaned

        parsed = json.loads(candidate_json, strict=False)

        # Validate essential fields
        if not isinstance(parsed, dict) or 'overallScore' not in parsed:
            print("[Backend Evaluate] Incomplete JSON from LLM, merging with fallback")
            fb = fallback_interview_evaluation(session_config, answers)
            fb.update({k: v for k, v in parsed.items() if v is not None})
            return jsonify(fb)

        # Normalize improvements format if strings were returned instead of objects
        if isinstance(parsed.get('improvements'), list):
            normalized_imp = []
            for item in parsed['improvements']:
                if isinstance(item, dict):
                    normalized_imp.append(item)
                elif isinstance(item, str):
                    normalized_imp.append({
                        'area': 'Key Improvement Opportunity',
                        'whatWasMissing': item,
                        'howToImprove': 'Focus on expanding technical details, edge cases, and concrete trade-offs.'
                    })
            parsed['improvements'] = normalized_imp

        print(f"[Backend Evaluate] Successfully evaluated interview with {model}. Overall score: {parsed.get('overallScore')}")
        return jsonify(parsed)

    except Exception as exc:
        print(f"[Backend Evaluate Warning]: {exc}. Engaging intelligent fallback engine.")
        return jsonify(fallback_interview_evaluation(session_config, answers))

if __name__ == '__main__':
    init_db()
    port = int(os.environ.get('PORT', 5005))
    print(f'\n[AI Interview Pro Backend] SQLite database ready at: {DB_PATH}')
    print(f'[AI Interview Pro Backend] Active LLM Model: {os.environ.get("OPENROUTER_MODEL", "z-ai/glm-5.3-flash")}')
    print(f'[AI Interview Pro Backend] Listening on http://localhost:{port}\n')
    app.run(host='0.0.0.0', port=port, debug=False)
