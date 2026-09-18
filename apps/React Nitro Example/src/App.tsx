import { View, Text } from "react-nitro-renderer";

export function App() {
  return (
    <View
      frame={{ x: 50, y: 100, width: 100, height: 100 }}
      backgroundColor={0xff0000ff}
    >
      <Text
        frame={{ x: 0, y: 0, width: 100, height: 50 }}
      >
        Hello, Nitro!
      </Text>
    </View>
  );
}
