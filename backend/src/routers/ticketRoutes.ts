import { Router, Request, Response } from 'express'
import { createTicket, getAllTickets, getTicketById, getTicketHistory, getTicketMessages, getTicketTasks, submitTicketUpdate } from '../services/ticketService.js'
import type { CreateTicketBody, SubmitTicketUpdateBody } from '../types/ticket.js'
import { requireAuth } from '../middleware/requireAuth.js'
import { requestDeliveryRetry } from '../services/mail/outboundMailService.js'
import { isEmailIntegrationEnabled } from '../config/features.js'

export const ticketRouter = Router()
ticketRouter.use(requireAuth)

/* --Ticket handling-- */
/* Get all tickets */
ticketRouter.get('/', async (req: Request, res: Response) => {
  try {
    const tickets = await getAllTickets()
    return res.status(200).json(tickets)
  } catch (error) {
    return res.status(500).json({ message: 'Something went wrong while fetching tickets' })
  }
}) 

/* Get a ticket by id */
ticketRouter.get('/:ticketId', async (req: Request, res: Response) => {
  try {
    const ticket = await getTicketById(req.params.ticketId)
    return res.status(200).json(ticket)
  } catch (error) {
    const err = error as { status?: number; message?: string }
    return res.status(err.status ?? 500).json({
      message: err.message ?? 'Something went wrong while fetching the ticket',
    })
  }
})

/* Create a new ticket */
ticketRouter.post('/', async (req: Request, res: Response) => {
  try {
    const created = await createTicket(
      req.body as CreateTicketBody,
      req.session.userId!,
    )

    return res.status(201).json(created)
  } catch (error) {
    const err = error as { status?: number; message?: string }

    return res.status(err.status ?? 500).json({
      message: err.message ?? 'Something went wrong while creating the ticket',
    })
  }
})

/* --Ticket message handling-- */
/* Get the ticket messages */
ticketRouter.get('/:ticketId/messages', async (req, res) => {
  try {
    const messages = await getTicketMessages(req.params.ticketId)
    return res.status(200).json(messages)
  } catch (error) {
    const err = error as { status?: number; message?: string }
    return res.status(err.status ?? 500).json({
      message: err.message ?? 'Something went wrong while fetching ticket messages',
    })
  }
})

/* Get the tickets linked to a project ticket */
ticketRouter.get('/:ticketId/tasks', async (req: Request, res: Response) => {
  try {
    const tasks = await getTicketTasks(req.params.ticketId)
    return res.status(200).json(tasks)
  } catch (error) {
    const err = error as { status?: number; message?: string }
    return res.status(err.status ?? 500).json({
      message: err.status ? err.message : 'Something went wrong while fetching the linked tasks',
    })
  }
})

/* Get the field change history of a ticket */
ticketRouter.get('/:ticketId/history', async (req: Request, res: Response) => {
  try {
    const history = await getTicketHistory(req.params.ticketId)
    return res.status(200).json(history)
  } catch (error) {
    const err = error as { status?: number; message?: string }
    return res.status(err.status ?? 500).json({
      message: err.status ? err.message : 'Something went wrong while fetching the ticket history',
    })
  }
})

ticketRouter.post('/:ticketId/messages/:messageId/retry', async (req: Request, res: Response) => {
  if (!isEmailIntegrationEnabled()) {
    return res.status(400).json({ message: 'Email integration is disabled' })
  }
  try {
    const delivery = await requestDeliveryRetry(
      req.params.ticketId,
      req.params.messageId,
      req.session.userId!,
      req.body,
    )
    return res.status(202).json({ delivery })
  } catch (error) {
    const err = error as { status?: number; message?: string }
    if (!err.status) console.error('Failed to queue outbound retry:', error)
    return res.status(err.status ?? 500).json({
      message: err.status ? err.message : 'Something went wrong while queuing the email retry',
    })
  }
})

/* Submit ticket field changes and an optional message together */
ticketRouter.post('/:ticketId/updates', async (req: Request, res: Response) => {
  try {
    const update = await submitTicketUpdate(
      req.params.ticketId,
      req.body as SubmitTicketUpdateBody,
      req.session.userId!,
    )

    return res.status(200).json(update)
  } catch (error) {
    const err = error as { status?: number; message?: string }

    return res.status(err.status ?? 500).json({
      message: err.message ?? 'Something went wrong while submitting the ticket update',
    })
  }
})


