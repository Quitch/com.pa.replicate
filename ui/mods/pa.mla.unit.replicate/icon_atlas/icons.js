(function () {
  try {
    model.strategicIcons(
      model
        .strategicIcons()
        .concat([
          "factory_1",
          "replicate_commander_1",
          "r_grug",
          "r_wall",
          "r_umbrella",
          "r_turret_1",
          "r_teleporter",
          "r_radar",
          "r_mine",
          "r_air_defense",
          "r_artillery",
          "r_artillery_big",
        ])
    );
  } catch (e) {
    console.error("Replicate: " + (e.stack || e.message || e));
  }
})();
