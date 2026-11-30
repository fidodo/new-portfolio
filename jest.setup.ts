import "@testing-library/jest-dom";

// jsdom doesn't implement scrollIntoView; several components call it on
// refs (e.g. ChatWidget's auto-scroll-to-bottom effect) and would
// otherwise throw "not a function" in every test that mounts them.
if (typeof Element !== "undefined" && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = jest.fn();
}
