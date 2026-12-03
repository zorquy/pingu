import { montarAgenda } from './tiendas-agenda.js'

if (location.hash === '#para-tiendas') location.replace('/para-tiendas')
else void montarAgenda()
