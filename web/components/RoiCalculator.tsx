'use client';

import { useState } from 'react';
import CheckoutButton from './CheckoutButton';

export default function RoiCalculator() {
  const [volume, setVolume] = useState<number>(250000);
  const [aov, setAov] = useState<number>(95);
  const [downtime, setDowntime] = useState<number>(2);

  const dropped = Math.round((volume * 0.015) * (downtime / 20));
  const revSaved = Math.round(dropped * 0.25 * aov);
  const devHours = Math.min(50, Math.round(6 + (volume / 60000) * 4));
  const devSaved = devHours * 120;
  const totalVal = revSaved + devSaved;

  const plan = volume > 500000 ? 'enterprise' : 'pro';
  const planCost = plan === 'enterprise' ? 199 : 49;
  const roi = Math.max(1, Math.round(totalVal / planCost));

  return (
    <div className="rounded-2xl border border-indigo-200 bg-white p-6 md:p-8 shadow-xl shadow-indigo-500/5 my-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-100 pb-6">
        <div>
          <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-bold text-indigo-700 uppercase tracking-wider">
            SXO ROI Calculator
          </span>
          <h3 className="text-2xl font-black text-slate-900 mt-2">
            Webhook Reliability &amp; ROI Estimator
          </h3>
          <p className="text-sm text-slate-600 mt-1">
            Calculate dev hours and revenue saved with guaranteed webhook delivery.
          </p>
        </div>
        <div className="rounded-xl bg-indigo-600 px-4 py-2 text-center text-white shadow-md">
          <div className="text-xs uppercase tracking-wider text-indigo-100">Estimated ROI</div>
          <div className="text-2xl font-black">{roi}x Return</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 my-8">
        <div className="space-y-6">
          <div>
            <div className="flex justify-between text-sm font-semibold text-slate-800 mb-2">
              <span>Monthly Inbound Webhook Events</span>
              <span className="font-mono text-indigo-600">{volume.toLocaleString()} / mo</span>
            </div>
            <input
              type="range"
              min={25000}
              max={2500000}
              step={25000}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm font-semibold text-slate-800 mb-2">
              <span>Average Order / Customer Value ($)</span>
              <span className="font-mono text-indigo-600">${aov}</span>
            </div>
            <input
              type="range"
              min={10}
              max={500}
              step={5}
              value={aov}
              onChange={(e) => setAov(Number(e.target.value))}
              className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>

          <div>
            <div className="flex justify-between text-sm font-semibold text-slate-800 mb-2">
              <span>Downstream Outage Hours (Monthly)</span>
              <span className="font-mono text-indigo-600">{downtime} hrs / mo</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              step={1}
              value={downtime}
              onChange={(e) => setDowntime(Number(e.target.value))}
              className="w-full accent-indigo-600 h-2 bg-slate-200 rounded-lg cursor-pointer"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-6 flex flex-col justify-between">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-slate-500">Monthly Value Preserved</div>
            <div className="text-3xl font-black text-slate-900 mt-1">
              ${totalVal.toLocaleString()} <span className="text-xs font-semibold text-slate-500">/ mo</span>
            </div>

            <div className="mt-4 divide-y divide-slate-200 text-sm">
              <div className="flex justify-between py-2 text-slate-600">
                <span>Dev time saved ({devHours} hrs @ $120/hr)</span>
                <span className="font-semibold text-slate-900">${devSaved.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 text-slate-600">
                <span>Lost revenue preserved ({dropped} events)</span>
                <span className="font-semibold text-emerald-600">+${revSaved.toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-2 text-slate-600">
                <span>Recommended Tier: <strong className="text-indigo-600 capitalize">{plan}</strong></span>
                <span className="font-semibold text-slate-900">${planCost}/mo</span>
              </div>
            </div>
          </div>

          <div className="mt-6 pt-4 border-t border-slate-200">
            <CheckoutButton
              plan={plan}
              className="w-full rounded-xl bg-indigo-600 px-5 py-3 text-center text-sm font-bold text-white shadow-md hover:bg-indigo-700 transition-all"
            >
              Deploy {plan === 'enterprise' ? 'Enterprise ($199/mo)' : 'Pro ($49/mo)'} — Instant Activation
            </CheckoutButton>
          </div>
        </div>
      </div>
    </div>
  );
}
