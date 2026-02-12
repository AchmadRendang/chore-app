import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.js';
import memberRoutes from './routes/members.js';
import choreRoutes from './routes/chores.js';

const app = express();
const PORT = 3001;

app.use(cors());
app.use(express.json());

app.use('/api/auth', authRoutes);
app.use('/api/members', memberRoutes);
app.use('/api/chores', choreRoutes);

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
