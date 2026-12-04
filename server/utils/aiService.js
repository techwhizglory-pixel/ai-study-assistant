const Groq = require('groq-sdk')

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY })

// One place to change the model. Override with GROQ_MODEL on Render without touching code.
const MODEL = process.env.GROQ_MODEL || 'openai/gpt-oss-20b'

// gpt-oss is a reasoning model: it spends tokens "thinking" before answering,
// and those count toward max_tokens. So limits are higher than before.
const callAI = async (messages, maxTokens) => {
    const response = await groq.chat.completions.create({
        model: MODEL,
        messages,
        max_tokens: maxTokens,
        temperature: 0.5,
        reasoning_effort: 'low'
    })
    return response.choices[0].message.content
}

// AI models sometimes wrap JSON in markdown or add extra words.
// This grabs the first {...} or [...] block and parses just that.
const parseJSON = (raw) => {
    const clean = raw.replace(/```json|```/g, '').trim()
    const start = clean.search(/[\[{]/)
    const end = Math.max(clean.lastIndexOf('}'), clean.lastIndexOf(']'))
    if (start === -1 || end === -1) throw new Error('AI did not return JSON')
    return JSON.parse(clean.slice(start, end + 1))
}

const summarizeText = async (text) => {
    const raw = await callAI([
        {
            role: 'system',
            content: `You are an expert academic study assistant. Return ONLY a JSON object, no markdown.

Return exactly this structure:
{
  "overview": "3-4 sentence paragraph about the topic",
  "keyPoints": ["Point 1", "Point 2", "Point 3", "Point 4", "Point 5"],
  "concepts": ["Concept 1", "Concept 2", "Concept 3"],
  "studyTip": "One specific study tip",
  "difficulty": "easy or medium or hard"
}`
        },
        { role: 'user', content: `Summarize these study notes:\n\n${text.slice(0, 3000)}` }
    ], 3000)

    try {
        return parseJSON(raw)
    } catch (e) {
        return { overview: raw, keyPoints: [], concepts: [], studyTip: '', difficulty: 'medium' }
    }
}

const askQuestion = async (text, question) => {
    return callAI([
        {
            role: 'system',
            content: `You are an expert tutor helping a student understand their study material.
Start with a direct answer, explain in depth with examples, use simple language and bullet points where helpful, and end with a real-world example. If the notes don't cover the question, say so.`
        },
        { role: 'user', content: `Study notes:\n\n${text.slice(0, 2000)}\n\nQuestion: ${question}` }
    ], 3000)
}

const generateQuiz = async (text, count, difficulty) => {
    const difficultyGuide = {
        easy: 'basic recall and definition questions',
        medium: 'application questions requiring concept understanding',
        hard: 'complex analysis requiring critical thinking'
    }

    const raw = await callAI([
        {
            role: 'system',
            content: `You are an expert quiz creator. Generate exactly ${count} ${difficulty} questions.
Difficulty: ${difficultyGuide[difficulty]}

Rules:
- Test real understanding, not memorization
- Wrong options must be plausible
- Exactly 4 options per question labeled A B C D
- Include an explanation for the correct answer
- Return ONLY a JSON array, no markdown

Format:
[
  {
    "question": "Question here?",
    "options": ["A. option1", "B. option2", "C. option3", "D. option4"],
    "answer": "A",
    "explanation": "This is correct because..."
  }
]`
        },
        { role: 'user', content: `Generate ${count} ${difficulty} questions from:\n\n${text.slice(0, 2000)}` }
    ], 4000)

    return parseJSON(raw)
}

const generateFlashcards = async (text) => {
    const raw = await callAI([
        {
            role: 'system',
            content: `You are a flashcard generator for academic study.
Front: a clear question or concept. Back: a complete, accurate answer.
Generate 10 flashcards. Return ONLY a JSON array, no markdown.

Format:
[
  { "front": "What is X?", "back": "X is... detailed explanation" }
]`
        },
        { role: 'user', content: `Generate flashcards from:\n\n${text.slice(0, 2000)}` }
    ], 3000)

    return parseJSON(raw)
}

module.exports = { summarizeText, askQuestion, generateQuiz, generateFlashcards }