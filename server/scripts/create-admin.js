// Creates an Admin login, or resets the password if the username already exists.
//
//   npm run create-admin -- <username> <password> [firstname] [lastname]
//   npm run create-admin -- admin MyNewPassword Teresita Parado
import bcrypt from 'bcryptjs';
import { pool } from '../src/db.js';

const [username, password, firstname = 'Admin', lastname = ''] = process.argv.slice(2);

if (!username || !password) {
  console.error('Usage: npm run create-admin -- <username> <password> [firstname] [lastname]');
  process.exit(1);
}
if (password.length < 6) {
  console.error('The password must be at least 6 characters.');
  process.exit(1);
}

try {
  const hash = await bcrypt.hash(password, 10);
  const [rows] = await pool.query('SELECT user_id, role FROM users WHERE username = ?', [username]);

  if (rows[0]) {
    if (rows[0].role !== 'Admin') {
      console.error(`"${username}" already exists as a ${rows[0].role} account, so it was left unchanged.`);
      process.exitCode = 1;
    } else {
      await pool.query('UPDATE users SET password = ?, is_active = 1 WHERE user_id = ?', [hash, rows[0].user_id]);
      console.log(`Password reset for admin "${username}".`);
    }
  } else {
    await pool.query(
      "INSERT INTO users (firstname, lastname, username, password, role) VALUES (?, ?, ?, ?, 'Admin')",
      [firstname, lastname, username, hash]
    );
    console.log(`Admin "${username}" created.`);
  }
} catch (err) {
  console.error('Could not reach the database:', err.code || err.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
