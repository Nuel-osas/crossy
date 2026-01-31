import React from "react";
import { StyleSheet, View } from "react-native";

import Images from "@/Images";
import State from "@/state";
import Button from "../Button";

export default function Footer({
  style,
  setGameState,
}) {
  return (
    <View style={[styles.container, style]}>
      <Button
        onPress={() => {
          setGameState(State.Game.none);
        }}
        imageStyle={[styles.button, { aspectRatio: 1.9 }]}
        source={Images.button.long_play}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 16,
  },
  button: {
    height: 56,
  },
});
