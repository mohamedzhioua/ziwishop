/** Where the API answers. It is read when the server starts, not at the build. */
export const apiUrl = process.env.API_URL || 'http://127.0.0.1:3001'
