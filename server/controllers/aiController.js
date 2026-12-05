const Note = require('../models/Note')
const Summary = require('../models/Summary')
const { summarizeText, askQuestion } = require('../utils/aiService')

const summarize = async (req, res) => {
    try {
        const { noteId } = req.body

        if (!noteId) {
            return res.status(400).json({ success: false, message: 'noteId is required' })
        }

        const note = await Note.findById(noteId)

        if (!note) {
            return res.status(404).json({ success: false, message: 'Note not found' })
        }

        if (note.userId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ success: false, message: 'Not authorized' })
        }

        if (!note.extractedText || note.extractedText.trim().length === 0) {
            return res.status(400).json({ success: false, message: 'This note has no readable text (scanned PDFs are not supported yet)' })
        }

        const summaryData = await summarizeText(note.extractedText)

        const summary = await Summary.create({
            userId: req.user._id,
            noteId,
            summary: summaryData
        })

        res.status(200).json({
            success: true,
            summary: summary.summary,
            noteTitle: note.title,
            summaryId: summary._id
        })
    } catch (error) {
        console.error('SUMMARIZE ERROR:', error.message)
        res.status(500).json({ success: false, message: 'Could not generate summary. Please try again.' })
    }
}

const askAI = async (req, res) => {
    try {
        const { noteId, question } = req.body

        if (!noteId || !question) {
            return res.status(400).json({ success: false, message: 'noteId and question are required' })
        }

        const note = await Note.findById(noteId)

        if (!note) {
            return res.status(404).json({ success: false, message: 'Note not found' })
        }

        if (note.userId.toString() !== req.user._id.toString()) {
            return res.status(401).json({ success: false, message: 'Not authorized' })
        }

        const answer = await askQuestion(note.extractedText, question)

        res.status(200).json({ success: true, answer, noteTitle: note.title })
    } catch (error) {
        console.error('ASK AI ERROR:', error.message)
        res.status(500).json({ success: false, message: 'Could not get an answer. Please try again.' })
    }
}

const getSummaries = async (req, res) => {
    try {
        const summaries = await Summary.find({ userId: req.user._id })
            .populate('noteId', 'title')
            .sort({ createdAt: -1 })

        res.status(200).json({ success: true, count: summaries.length, summaries })
    } catch (error) {
        console.error('GET SUMMARIES ERROR:', error.message)
        res.status(500).json({ success: false, message: 'Could not load summaries.' })
    }
}

module.exports = { summarize, askAI, getSummaries }