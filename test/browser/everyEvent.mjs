/**
 * Loaded into the production server before it starts (`node --import`): evlog keeps every event. It draws one in ten
 * of its `info` events with `Math.random` in production, and a test of a request's event needs that one. The build
 * itself is untouched.
 */
Math.random = () => 0
