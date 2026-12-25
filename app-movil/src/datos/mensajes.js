// Mandar un mensaje: sale en la conversación al momento y, sin cobertura, espera en el móvil hasta enviarse aunque se
// cierre la app (base/pendientes.js). Van en fila, para que lleguen en orden.
import { cliente } from '../base/datos'
import { avisar } from '../base/avisar'
import { ofrecerAvisos } from '../base/ofrecer'
import { sendMessage } from '../../../js/messages.js'

export const ENVIAR = ['mensaje', 'enviar']
cliente.setMutationDefaults(ENVIAR, {
  scope: { id: 'mensaje' }, networkMode: 'online',
  mutationFn: ({ conv, texto, _yo }) => sendMessage(conv, _yo, texto),
  onError: (_, v) => avisar(`Un mensaje no se ha enviado: «${v.texto.slice(0, 40)}»`, 'error'),
  onSuccess: () => ofrecerAvisos('mensaje'),
  onSettled: (_, __, v) => { cliente.invalidateQueries({ queryKey: ['hilo', v.conv] }); cliente.invalidateQueries({ queryKey: ['conversaciones'] }) },
})
