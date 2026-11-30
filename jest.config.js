const nextJest = require("next/jest");

const createJestConfig = nextJest({ dir: "./" });

/** @type {import('jest').Config} */
const customJestConfig = {
  setupFilesAfterEnv: ["<rootDir>/jest.setup.ts"],
  testEnvironment: "jest-environment-jsdom",
  testPathIgnorePatterns: ["<rootDir>/.next/", "<rootDir>/node_modules/"],
  // lucide-react ships ESM-only output; without this it fails with
  // "Must use import to load ES Module" when pulled in by components under test.
  transformIgnorePatterns: ["/node_modules/(?!(lucide-react)/)"],
};

module.exports = createJestConfig(customJestConfig);
