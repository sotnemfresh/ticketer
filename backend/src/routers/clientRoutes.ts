import { Router, Request, Response } from 'express'
import { requireAuth } from '../middleware/requireAuth.js'
import { requireAgent } from '../middleware/requireAgent.js'
import { createClient, listClients, updateClient } from '../services/clients/clientService.js'

export const clientRouter = Router()
clientRouter.use(requireAuth)

function respondWithError(res: Response, error: unknown, fallback: string) {
  const err = error as { status?: number; message?: string }
  if (!err?.status) console.error(fallback, error)
  return res.status(err?.status ?? 500).json({ message: err?.status ? err.message : fallback })
}

clientRouter.get('/', async (_req: Request, res: Response) => {
  try {
    return res.status(200).json(await listClients())
  } catch (error) {
    return respondWithError(res, error, 'Something went wrong while fetching clients')
  }
})

clientRouter.post('/', requireAgent, async (req: Request, res: Response) => {
  try {
    return res.status(201).json(await createClient(req.body))
  } catch (error) {
    return respondWithError(res, error, 'Something went wrong while creating the client')
  }
})

clientRouter.patch('/:id', requireAgent, async (req: Request, res: Response) => {
  try {
    return res.status(200).json(await updateClient(req.params.id, req.body))
  } catch (error) {
    return respondWithError(res, error, 'Something went wrong while updating the client')
  }
})
