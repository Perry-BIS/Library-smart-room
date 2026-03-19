import React from 'react';
import { Award } from 'lucide-react';

export default function CreditScoreBadge({ score = 100, tier = 'standard' }) {
  const getScoreColor = () => {
    if (score >= 90) return 'bg-green-100 text-green-800';
    if (score >= 75) return 'bg-blue-100 text-blue-800';
    if (score >= 60) return 'bg-yellow-100 text-yellow-800';
    return 'bg-red-100 text-red-800';
  };

  const getTierName = () => {
    if (score >= 90) return 'Elite';
    if (score >= 75) return 'Standard';
    if (score >= 60) return 'Restricted';
    return 'Suspended';
  };

  return (
    <div className={`inline-flex items-center px-3 py-1 rounded-full text-sm font-semibold ${getScoreColor()}`}>
      <Award className="w-4 h-4 mr-1" />
      {getTierName()}
    </div>
  );
}
