(function () {
  try {
    // The build bar labels only the tabs in this list. It makes a tab for any other
    // name in the build map, with no label.
    model.BuildSet.tabsTemplate = model.BuildSet.tabsTemplate.concat([
      ["grug", "!LOC:factory"],
      ["build", "!LOC:build"],
      ["gruglike", "!LOC:bot"],
    ]);
  } catch (e) {
    console.error("Replicate: " + (e.stack || e.message || e));
  }
})();
