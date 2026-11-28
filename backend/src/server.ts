import express, { Request, Response } from 'express'
import session from 'express-session'
import { randomBytes } from 'node:crypto'
import { ticketRouter } from './routers/ticketRoutes.js'
import { userRouter } from './routers/userRoutes.js'
import { authRoutes } from './routers/authRoutes.js'
import { searchRouter } from './routers/searchRoutes.js'
import { clientRouter } from './routers/clientRoutes.js'
import { startMailPoller } from './services/mail/mailPoller.js'
import cors from 'cors'
import 'dotenv/config'
import { startOutboundMailWorker } from './services/mail/outboundMailWorker.js'
import { isEmailIntegrationEnabled } from './config/features.js'
import { ensureFirstAdmin } from './services/users/bootstrapAdmin.js'

const app = express()
const port = process.env.PORT || 3000
const SESSION_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000

let sessionSecret = process.env.SESSION_SECRET
if (!sessionSecret) {
  console.warn('SESSION_SECRET is not set; using a random secret, so sessions end when the server restarts')
  sessionSecret = randomBytes(32).toString('hex')
}

app.use(express.json())

app.use(session({
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, sameSite: 'lax', maxAge: SESSION_MAX_AGE_MS },
}))

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
}))

app.use('/api/tickets', ticketRouter)
app.use('/api/users', userRouter)
app.use('/api/search', searchRouter)
app.use('/api/clients', clientRouter)
app.use("/api/auth", authRoutes);

app.get('/', (req: Request, res: Response) => {
  res.send('Hello, World!')
})

try {
  await ensureFirstAdmin()
} catch (error) {
  console.error('First-admin setup failed:', error)
}

app.listen(port, () => {
  console.log(`Server is running on http://localhost:${port}`)
  if (isEmailIntegrationEnabled()) {
    startMailPoller()
    startOutboundMailWorker()
  } else {
    console.log('Email integration is disabled (EMAIL_INTEGRATION_ENABLED is not "true")')
  }
})

export default app