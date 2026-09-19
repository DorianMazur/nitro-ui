import { useEffect, useState } from "react";
import { View, Text } from "react-nitro-renderer";

export function App() {
  const [text, setText] = useState("Yoga"); 

  useEffect(() => {
    setTimeout(() => {
      setText("Yoga :)");
    }, 1000);
  }, []);

  return (
    <View flex={1} alignItems="center" justifyContent="center">
      <View height={100} width={100} backgroundColor={0xff0000ff}>
        <Text alignSelf="flex-start" backgroundColor={0x0000ff20}>{text}</Text>
      </View>
    </View>
  );
}
