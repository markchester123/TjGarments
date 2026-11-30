// An error with an HTTP status. The message is shown to the user by the React app.
export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// Lets async route handlers throw: errors are passed to the error handler below.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export function notFound(req, res) {
  res.status(404).json({ message: 'Not found.' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) return res.status(err.status).json({ message: err.message });

  // multer (file upload) problems
  if (err?.code === 'LIMIT_FILE_SIZE') return res.status(400).json({ message: 'That file is too large.' });
  if (err?.name === 'MulterError') return res.status(400).json({ message: 'The file could not be uploaded.' });

  // Errors raised by the database. The triggers in tj_garments.sql use SIGNAL SQLSTATE '45000'
  // for business rules (e.g. "No price list entry found..."), so their text is safe to show.
  if (err?.sqlState === '45000' && err.sqlMessage) return res.status(400).json({ message: err.sqlMessage });
  if (err?.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'That value already exists.' });
  if (err?.code === 'ER_DATA_TOO_LONG') return res.status(400).json({ message: 'One of the values is too long.' });
  if (err?.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'A selected record does not exist.' });
  if (err?.code === 'ER_BAD_NULL_ERROR') return res.status(400).json({ message: 'A required value is missing.' });
  if (err?.type === 'entity.parse.failed') return res.status(400).json({ message: 'Invalid request.' });

  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server. Please try again.' });
}
