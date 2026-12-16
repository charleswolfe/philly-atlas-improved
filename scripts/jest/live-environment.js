// The React Native preset swaps fetch for a stub. Live tests keep Node's fetch.
const NativeEnvironment = require('jest-expo/src/preset/nativeEnvironment');

module.exports = class LiveEnvironment extends NativeEnvironment {
  constructor(config, context) {
    super(config, context);
    this.global.__nodeFetch = fetch;
  }
};
