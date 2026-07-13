'use client';

import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

export function MasteryChart({
  data,
}: {
  data: Array<{ score: number | null; topicName: string }>;
}) {
  return (
    <div className="h-64 w-full" aria-label="Topic mastery chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid stroke="#d9dfdc" strokeDasharray="3 3" />
          <XAxis dataKey="topicName" tick={{ fontSize: 12 }} />
          <YAxis domain={[0, 1]} tick={{ fontSize: 12 }} />
          <Tooltip formatter={(value) => `${Math.round(Number(value) * 100)}%`} />
          <Line
            type="monotone"
            dataKey="score"
            stroke="#167c78"
            strokeWidth={3}
            dot={{ fill: '#d89b35', r: 4 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
