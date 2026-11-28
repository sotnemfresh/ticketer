export function isEmailIntegrationEnabled() {
  return process.env.EMAIL_INTEGRATION_ENABLED === 'true'
}
