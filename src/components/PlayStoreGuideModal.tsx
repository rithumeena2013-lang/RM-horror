import React, { useState } from 'react';
import {
  Check,
  CheckSquare,
  Copy,
  Download,
  ExternalLink,
  Globe,
  KeyRound,
  Layers,
  ShieldCheck,
  Smartphone,
  Square,
  Store,
  Terminal,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PlayStoreGuideModalProps {
  onClose: () => void;
}

const TWA_STEPS = [
  { id: 'host', label: 'Deploy dist/ to a public, login-free HTTPS host (Vercel, Cloudflare Pages, Netlify)' },
  { id: 'icons', label: 'Verify 192×192, 512×512 & 512×512 maskable icons + prepare 1024×500 Play Store banner' },
  { id: 'init', label: 'Run bubblewrap init against your public /manifest.webmanifest (landscape + fullscreen)' },
  { id: 'keystore', label: 'Create & safely back up your release upload keystore (.keystore) and alias password' },
  { id: 'build', label: 'Run bubblewrap build to generate app-release-bundle.aab & app-release-signed.apk' },
  { id: 'assetlinks', label: 'Host generated assetlinks.json at /.well-known/assetlinks.json with Play Console SHA-256' },
  { id: 'verify', label: 'Test APK fullscreen launch (no Chrome URL bar) & upload signed .aab to Play Console' },
];

export const PlayStoreGuideModal: React.FC<PlayStoreGuideModalProps> = ({ onClose }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [tab, setTab] = useState<'twa' | 'playstore' | 'free'>('twa');
  const [publicHost, setPublicHost] = useState('https://rm-horror-3d.vercel.app');
  const [packageId, setPackageId] = useState('com.rmhorror3d.hauntedschool');
  const [keyAlias, setKeyAlias] = useState('android');
  const [sha256, setSha256] = useState(
    'AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99:AA:BB:CC:DD:EE:FF:00:11:22:33:44:55:66:77:88:99'
  );
  const [checkedSteps, setCheckedSteps] = useState<Record<string, boolean>>({
    icons: true,
  });
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);

  const appOrigin = typeof window !== 'undefined' ? window.location.origin : 'https://rm-horror-3d.vercel.app';
  const normalizedHost = publicHost.trim().replace(/\/+$/, '') || 'https://rm-horror-3d.vercel.app';
  const cleanPackageId = packageId.trim() || 'com.rmhorror3d.hauntedschool';
  const cleanAlias = keyAlias.trim() || 'android';

  const bubblewrapInitCmd = `npm install -g @bubblewrap/cli\nbubblewrap init --manifest=${normalizedHost}/manifest.webmanifest`;
  const bubblewrapBuildCmd = `bubblewrap build\n# Outputs: app-release-bundle.aab (Play Store) & app-release-signed.apk`;
  const keytoolCmd = `keytool -list -v -keystore ./android.keystore -alias ${cleanAlias}`;

  const assetLinksJson = JSON.stringify(
    [
      {
        relation: ['delegate_permission/common.handle_all_urls'],
        target: {
          namespace: 'android_app',
          package_name: cleanPackageId,
          sha256_cert_fingerprints: [sha256.trim()],
        },
      },
    ],
    null,
    2
  );

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).then(() => {
      setCopiedTarget(id);
      setTimeout(() => setCopiedTarget(null), 1800);
    });
  };

  const handleDownloadAssetLinks = () => {
    const blob = new Blob([assetLinksJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'assetlinks.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleStep = (id: string) => {
    setCheckedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const completedCount = TWA_STEPS.filter((s) => checkedSteps[s.id]).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-4">
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-xl border border-white/15 bg-[#0a0c10] p-5 shadow-2xl sm:p-6">
        <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
          <div>
            <h3 className="font-display text-2xl font-semibold text-[#e7e2d8]">
              Publish RM Horror 3D — Bubblewrap TWA, Play Store &amp; Free Stores
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Landscape PWA Manifest, Compact ~2.5 MB Install (1 GB Persistent Offline Budget), Max-FPS Support & Universal Controls.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg border border-white/10 p-2 text-slate-400 hover:bg-white/5 hover:text-white"
            aria-label="Close Publishing Guide"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="mt-4 flex flex-wrap gap-2 border-b border-white/10 pb-3">
          <button
            onClick={() => setTab('twa')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'twa'
                ? 'border border-amber-500/60 bg-amber-950/75 text-amber-100'
                : 'border border-white/10 bg-[#060709] text-slate-400 hover:text-white'
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            Bubblewrap TWA Checklist ({completedCount}/{TWA_STEPS.length})
          </button>
          <button
            onClick={() => setTab('playstore')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'playstore'
                ? 'border border-red-500/50 bg-red-900/70 text-red-100'
                : 'border border-white/10 bg-[#060709] text-slate-400 hover:text-white'
            }`}
          >
            <Store className="h-3.5 w-3.5" />
            PWABuilder (.aab)
          </button>
          <button
            onClick={() => setTab('free')}
            className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              tab === 'free'
                ? 'border border-emerald-500/50 bg-emerald-900/70 text-emerald-100'
                : 'border border-white/10 bg-[#060709] text-slate-400 hover:text-white'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            $0 Zero-Fee Stores
          </button>
        </div>

        <div className="mt-4 space-y-5 overflow-y-auto touch-pan-y pr-1 text-xs leading-relaxed text-slate-300">
          {/* Direct Android / Mobile Install */}
          <div className="rounded-lg border border-amber-500/30 bg-[#12151c] p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-sm font-semibold text-[#e7e2d8]">Instant Device Install ($0 PWA)</div>
                <p className="mt-0.5 text-xs text-slate-400">
                  {isInstalled
                    ? 'Running in standalone full-screen landscape app mode.'
                    : isIOS
                    ? 'On iOS Safari: tap Share → Add to Home Screen.'
                    : 'Install RM Horror directly as a full-screen offline-ready landscape game.'}
                </p>
              </div>
              {isInstallable && !isInstalled && (
                <button
                  onClick={install}
                  className="flex items-center gap-2 rounded-lg bg-red-800 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700"
                >
                  <Smartphone className="h-4 w-4" />
                  Install App
                </button>
              )}
            </div>
          </div>

          {tab === 'twa' && (
            <>
              {/* Interactive Readiness Checklist */}
              <section className="rounded-lg border border-amber-500/30 bg-[#0f1116] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#e7e2d8]">
                    <ShieldCheck className="h-4 w-4 text-amber-400" />
                    Trusted Web Activity (TWA) Release Checklist
                  </div>
                  <span className="font-mono-tabular text-[11px] font-semibold text-amber-300">
                    {completedCount}/{TWA_STEPS.length} Completed
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {TWA_STEPS.map((step, index) => {
                    const checked = Boolean(checkedSteps[step.id]);
                    return (
                      <button
                        key={step.id}
                        type="button"
                        onClick={() => toggleStep(step.id)}
                        className={`flex w-full items-start gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors ${
                          checked
                            ? 'border-emerald-500/35 bg-emerald-950/25 text-emerald-100'
                            : 'border-white/10 bg-[#060709] text-slate-300 hover:border-white/25'
                        }`}
                      >
                        {checked ? (
                          <CheckSquare className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                        ) : (
                          <Square className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
                        )}
                        <span>
                          <strong className="mr-1.5 text-slate-400">{index + 1}.</strong>
                          {step.label}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* Step 1: Icon & Manifest Preparation */}
              <section className="space-y-2.5 rounded-lg border border-white/10 bg-[#0c0f15] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#e7e2d8]">
                  <Layers className="h-4 w-4 text-amber-400" />
                  Step 1 · Icon & Manifest Preparation (Pre-Configured)
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div className="rounded-lg border border-emerald-500/25 bg-[#060709] p-2.5">
                    <div className="font-semibold text-emerald-300">App & Launcher Icons Included</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
                      <li><code>/pwa-192x192.png</code> (192×192, purpose: any)</li>
                      <li><code>/pwa-512x512.png</code> (512×512, Play Store Hi-Res icon)</li>
                      <li><code>/pwa-maskable-512x512.png</code> (Android adaptive safe-zone icon)</li>
                      <li><code>/apple-touch-icon.png</code> &amp; <code>/icon.svg</code></li>
                    </ul>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-[#060709] p-2.5">
                    <div className="font-semibold text-amber-300">Store Listing Assets You Still Capture</div>
                    <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px] text-slate-300">
                      <li>Play Console Feature Graphic: <code>1024×500</code> PNG/JPEG</li>
                      <li>At least 2 landscape screenshots (<code>16:9</code>, e.g. <code>1920×1080</code>)</li>
                      <li>Manifest orientation: locked to <code>landscape</code> &amp; <code>fullscreen</code></li>
                      <li>Requirements: Node.js 18+, JDK 17, Android SDK (auto-fetched)</li>
                    </ul>
                  </div>
                </div>
              </section>

              {/* Step 2: Public URL & Bubblewrap Init */}
              <section className="space-y-2.5 rounded-lg border border-white/10 bg-[#0c0f15] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#e7e2d8]">
                  <Terminal className="h-4 w-4 text-amber-400" />
                  Step 2 · Initialize TWA Project with Bubblewrap CLI
                </div>
                {/ais-(dev|pre)-/i.test(appOrigin) && (
                  <div className="rounded-lg border border-red-500/40 bg-red-950/35 p-2.5 text-[11px] text-red-100">
                    <strong>Note:</strong> Do not point Bubblewrap to private AI Studio preview links (<span className="font-mono-tabular">{appOrigin}</span>). Deploy <code>dist/</code> to a public host (Vercel, Netlify Drop, Cloudflare Pages) first and enter that URL below.
                  </div>
                )}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  <label className="block">
                    <span className="text-[11px] text-slate-400">Your Public HTTPS URL</span>
                    <input
                      value={publicHost}
                      onChange={(e) => setPublicHost(e.target.value)}
                      placeholder="https://rm-horror.vercel.app"
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#060709] px-3 py-2 font-mono-tabular text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </label>
                  <label className="block">
                    <span className="text-[11px] text-slate-400">Android Package ID (Application ID)</span>
                    <input
                      value={packageId}
                      onChange={(e) => setPackageId(e.target.value)}
                      placeholder="com.rmhorror.hauntedschool"
                      className="mt-1 w-full rounded-lg border border-white/15 bg-[#060709] px-3 py-2 font-mono-tabular text-xs text-white focus:border-amber-500 focus:outline-none"
                    />
                  </label>
                </div>
                <div className="relative">
                  <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#060709] p-3 pr-20 font-mono-tabular text-[11px] text-amber-200">
                    {bubblewrapInitCmd}
                  </pre>
                  <button
                    onClick={() => copyText('init', bubblewrapInitCmd)}
                    className="absolute top-2 right-2 flex items-center gap-1 rounded border border-white/15 bg-[#12161d] px-2.5 py-1 text-[11px] text-slate-200 hover:bg-[#1a2029]"
                  >
                    {copiedTarget === 'init' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedTarget === 'init' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <ul className="list-disc space-y-1 pl-4 text-[11px] text-slate-400">
                  <li>When prompted by Bubblewrap: accept <strong>landscape</strong> orientation, <strong>fullscreen</strong> display mode, and package ID <code>{cleanPackageId}</code>.</li>
                  <li>Choose <strong>Yes</strong> when Bubblewrap asks to generate a new signing keystore (saved as <code>./android.keystore</code>).</li>
                </ul>
              </section>

              {/* Step 3: APK / AAB Signing & Build */}
              <section className="space-y-2.5 rounded-lg border border-white/10 bg-[#0c0f15] p-4">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#e7e2d8]">
                  <KeyRound className="h-4 w-4 text-amber-400" />
                  Step 3 · Keystore Signing &amp; Build Signed APK / AAB
                </div>
                <label className="block max-w-xs">
                  <span className="text-[11px] text-slate-400">Keystore Alias Name (default: android)</span>
                  <input
                    value={keyAlias}
                    onChange={(e) => setKeyAlias(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#060709] px-3 py-2 font-mono-tabular text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </label>
                <div className="relative">
                  <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#060709] p-3 pr-20 font-mono-tabular text-[11px] text-emerald-200">
                    {bubblewrapBuildCmd}
                  </pre>
                  <button
                    onClick={() => copyText('build', bubblewrapBuildCmd)}
                    className="absolute top-2 right-2 flex items-center gap-1 rounded border border-white/15 bg-[#12161d] px-2.5 py-1 text-[11px] text-slate-200 hover:bg-[#1a2029]"
                  >
                    {copiedTarget === 'build' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedTarget === 'build' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="relative">
                  <div className="mb-1 text-[11px] text-slate-400">Extract your Upload Key SHA-256 fingerprint for local APK verification:</div>
                  <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#060709] p-3 pr-20 font-mono-tabular text-[11px] text-slate-200">
                    {keytoolCmd}
                  </pre>
                  <button
                    onClick={() => copyText('keytool', keytoolCmd)}
                    className="absolute right-2 bottom-2 flex items-center gap-1 rounded border border-white/15 bg-[#12161d] px-2.5 py-1 text-[11px] text-slate-200 hover:bg-[#1a2029]"
                  >
                    {copiedTarget === 'keytool' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedTarget === 'keytool' ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-2.5 text-[11px] text-amber-100/90">
                  <strong>Signing Tip:</strong> Back up <code>android.keystore</code> and its passwords securely offline. After uploading <code>app-release-bundle.aab</code> to Google Play Console, copy the <strong>App Signing key SHA-256</strong> from <em>Play Console → Setup → App Integrity</em> and add it below so production installs launch without the Chrome URL bar.
                </div>
              </section>

              {/* Step 4: Digital Asset Links Generator */}
              <section className="space-y-2.5 rounded-lg border border-white/10 bg-[#0c0f15] p-4">
                <div className="text-sm font-semibold text-[#e7e2d8]">
                  Step 4 · Digital Asset Links (<code>/.well-known/assetlinks.json</code>)
                </div>
                <p className="text-[11px] text-slate-400">
                  Paste your SHA-256 fingerprint below (from <code>keytool</code> or Play Console App Integrity), download <code>assetlinks.json</code>, place it in <code>public/.well-known/assetlinks.json</code>, and redeploy to <code>{normalizedHost}</code>.
                </p>
                <label className="block">
                  <span className="text-[11px] text-slate-400">SHA-256 Certificate Fingerprint</span>
                  <input
                    value={sha256}
                    onChange={(e) => setSha256(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-white/15 bg-[#060709] px-3 py-2 font-mono-tabular text-xs text-white focus:border-amber-500 focus:outline-none"
                  />
                </label>
                <pre className="overflow-x-auto rounded-lg border border-white/10 bg-[#060709] p-3 font-mono-tabular text-[11px] text-slate-300">
                  {assetLinksJson}
                </pre>
                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={() => copyText('assetlinks', assetLinksJson)}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161d] px-3 py-2 text-xs font-medium text-[#e7e2d8] hover:bg-[#191f28]"
                  >
                    {copiedTarget === 'assetlinks' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    {copiedTarget === 'assetlinks' ? 'Copied JSON' : 'Copy assetlinks.json'}
                  </button>
                  <button
                    onClick={handleDownloadAssetLinks}
                    className="flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#12161d] px-3 py-2 text-xs font-medium text-[#e7e2d8] hover:bg-[#191f28]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download assetlinks.json
                  </button>
                </div>
              </section>
            </>
          )}

          {tab === 'free' && (
            <>
              <section className="space-y-2.5 rounded-lg border border-emerald-500/25 bg-[#0d1412] p-4">
                <h4 className="text-sm font-semibold text-emerald-200">
                  100% Free Android &amp; Web Stores ($0 Developer Fee)
                </h4>
                <p className="text-[11px] text-emerald-100/80">
                  Want both $0 publishing fees AND $0 downloads for players? Package a signed Android APK via Bubblewrap or PWABuilder and publish to these zero-fee stores:
                </p>
                <ol className="list-decimal space-y-2 pl-4 text-slate-300">
                  <li>
                    <strong>Free Android Stores ($0 Fee) — Samsung Galaxy Store &amp; Amazon Appstore:</strong>{' '}
                    Upload your <code>app-release-signed.apk</code> generated by Bubblewrap or{' '}
                    <a
                      href="https://www.pwabuilder.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-amber-400 underline"
                    >
                      PWABuilder.com <ExternalLink className="h-3 w-3" />
                    </a>{' '}
                    for <strong>$0</strong>.
                  </li>
                  <li>
                    <strong>Free Game Store — itch.io (Web + Android APK, $0):</strong>{' '}
                    Run <code className="text-emerald-300">npm run build</code>, zip the <code className="text-emerald-300">dist/</code> folder,
                    and upload it to{' '}
                    <a
                      href="https://itch.io/developers"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-amber-400 underline"
                    >
                      itch.io <ExternalLink className="h-3 w-3" />
                    </a>{' '}
                    as a <strong>Free HTML5 + Android APK Game</strong> in landscape orientation (<code className="text-emerald-300">1280×720</code> + Fullscreen enabled).
                  </li>
                  <li>
                    <strong>Free Worldwide Hosting — Vercel / Netlify / Cloudflare Pages / GitHub Pages ($0):</strong>{' '}
                    Host the PWA for free over HTTPS so anyone can install it offline directly in Android Chrome without needing a store.
                  </li>
                </ol>
              </section>

              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {[
                  { name: 'Samsung / Amazon', desc: '$0 Fee · Android Stores' },
                  { name: 'itch.io', desc: '$0 · HTML5 & Android APK' },
                  { name: 'Vercel / Netlify', desc: '$0 · Instant Offline PWA' },
                  { name: 'Landscape Lock', desc: 'Pre-configured 16:9 UI' },
                ].map((dev) => (
                  <div key={dev.name} className="rounded-lg border border-white/10 bg-[#060709] p-2.5">
                    <div className="text-xs font-semibold text-[#e7e2d8]">{dev.name}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{dev.desc}</div>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'playstore' && (
            <>
              <div className="rounded-lg border border-amber-500/35 bg-[#120d0a] p-3 text-[11px] text-amber-100/95">
                <strong>Free or Not? Clear Breakdown:</strong>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-slate-300">
                  <li><strong>Building the game &amp; .aab/.apk bundle:</strong> <span className="font-semibold text-emerald-300">100% Free ($0)</span> via PWABuilder / Bubblewrap.</li>
                  <li><strong>Making players download your game free:</strong> <span className="font-semibold text-emerald-300">Free ($0)</span> on Google Play.</li>
                  <li><strong>Google Play Developer Account:</strong> <span className="font-semibold text-amber-300">One-time $25 Google registration fee</span> (set by Google, not free).</li>
                  <li><strong>Want $0 developer fee too?</strong> Switch to the <strong>$0 Zero-Fee Stores</strong> tab (Samsung Galaxy Store, Amazon Appstore, itch.io APK, or direct PWA Install).</li>
                </ul>
              </div>

              {/* Step-by-step Free .aab packaging */}
              <section className="space-y-2.5">
                <h4 className="text-sm font-semibold text-[#e7e2d8]">
                  Browser Packaging via PWABuilder (.aab)
                </h4>
                {/ais-(dev|pre)-/i.test(appOrigin) && (
                  <div className="rounded-lg border border-red-500/40 bg-red-950/35 p-2.5 text-[11px] text-red-100">
                    <strong>Important:</strong> AI Studio preview URLs (<span className="font-mono-tabular">{appOrigin}</span>) require Google login, so <strong>PWABuilder will fail with Status 500</strong> if you paste this preview link. Export/build <code className="text-amber-300">dist/</code> and drag-and-drop it onto a public host like{' '}
                    <a
                      href="https://app.netlify.com/drop"
                      target="_blank"
                      rel="noreferrer"
                      className="text-amber-300 underline"
                    >
                      Netlify Drop
                    </a>{' '}
                    or Vercel/Cloudflare Pages first, then paste that public URL into PWABuilder.
                  </div>
                )}
                <ol className="list-decimal space-y-1.5 pl-4 text-slate-300">
                  <li>
                    Run <code className="text-amber-300">npm run build</code> and publish the generated <code className="text-amber-300">dist/</code> folder to a public, login-free HTTPS host (e.g.{' '}
                    <a
                      href="https://app.netlify.com/drop"
                      target="_blank"
                      rel="noreferrer"
                      className="text-amber-400 underline"
                    >
                      app.netlify.com/drop
                    </a>
                    , Vercel, Cloudflare Pages, or GitHub Pages).
                  </li>
                  <li>
                    Open{' '}
                    <a
                      href="https://www.pwabuilder.com/"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-amber-400 underline hover:text-amber-300"
                    >
                      PWABuilder.com <ExternalLink className="h-3 w-3" />
                    </a>{' '}
                    (completely free), paste your public <code className="text-amber-300">https://...</code> URL, and choose <strong>Package for Stores → Android (Google Play)</strong>.
                  </li>
                  <li>
                    Download the generated signed <strong>.aab</strong>, host <strong>assetlinks.json</strong> from the Bubblewrap TWA tab at <code>/.well-known/assetlinks.json</code>, and upload your release to Google Play Console with Pricing set to <strong>Free</strong>.
                  </li>
                </ol>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
