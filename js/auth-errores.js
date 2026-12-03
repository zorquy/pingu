export function friendlyAuthError(error) {
  const msg = (error?.message || '').toLowerCase()
  if (msg.includes('rate limit') || msg.includes('too many')) {
    return 'Demasiados intentos seguidos. Espera un minuto e inténtalo de nuevo.'
  }
  // El «soy una persona» (1312): sin token, o uno caducado o ya usado.
  if (msg.includes('captcha')) {
    return 'No hemos podido comprobar que eres una persona. Espera a que se marque la casilla de Cloudflare (o recarga la página) y vuelve a probar.'
  }
  if (msg.includes('invalid login credentials') || msg.includes('invalid_credentials')) {
    return 'Email o contraseña incorrectos.'
  }
  if (msg.includes('already registered') || msg.includes('already been registered') || msg.includes('user already exists')) {
    return 'Ya existe una cuenta con ese email. Inicia sesión en vez de crear una nueva (o usa "¿Olvidaste tu contraseña?" si te registraste antes sin contraseña).'
  }
  if (msg.includes('not confirmed')) {
    return 'Confirma tu cuenta desde el enlace que te enviamos por email antes de iniciar sesión.'
  }
  if (msg.includes('invalid format') || msg.includes('unable to validate email')) {
    return 'Revisa que el email sea correcto.'
  }
  if (msg.includes('password') && (msg.includes('short') || msg.includes('character') || msg.includes('weak'))) {
    return 'La contraseña debe tener al menos 8 caracteres, con mayúsculas, minúsculas, números y símbolos.'
  }
  if (error?.name === 'AuthRetryableFetchError' || msg === '{}') {
    if (!error?.status) return 'No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.'
    return 'Ha fallado el servidor y no hemos podido crear la cuenta. Inténtalo en unos minutos o entra con Google.'
  }
  return error?.message || 'Ha ocurrido un error. Inténtalo de nuevo.'
}
