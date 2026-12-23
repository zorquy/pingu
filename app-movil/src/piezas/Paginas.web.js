// Solo para mirar la app en el ordenador mientras se hace: el paginador de verdad es nativo.
import { Children, forwardRef, useImperativeHandle, useState } from 'react'
import { View } from 'react-native'
export default forwardRef(function Paginas({ children, initialPage = 0, onPageSelected, style }, ref) {
  const [i, setI] = useState(initialPage)
  useImperativeHandle(ref, () => ({ setPage: (n) => { setI(n); onPageSelected?.({ nativeEvent: { position: n } }) } }))
  return <View style={style}>{Children.map(children, (c, n) => <View style={{ flex: 1, display: n === i ? 'flex' : 'none' }}>{c}</View>)}</View>
})
