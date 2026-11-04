import { useCallback } from 'react'
import { TapGestureRecognizer, Text } from 'react-nitro-renderer'

export function DemoButton({ label, onPress }: { label: string; onPress: () => void }) {
  const createGesture = useCallback(() => {
    const gesture = new TapGestureRecognizer()
    gesture.onTap = onPress
    return [gesture]
  }, [onPress])

  return (
    <Text
      layout={{ paddingHorizontal: 14, paddingVertical: 12, marginRight: 8 }}
      style={{ backgroundColor: 0xe7eaf0ff, cornerRadius: 10 }}
      gestureRecognizers={createGesture}
    >
      {label}
    </Text>
  )
}
