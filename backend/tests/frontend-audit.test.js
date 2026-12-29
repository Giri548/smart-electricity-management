const fs = require('fs');
const path = require('path');

const frontendRoot = path.resolve(__dirname, '../../frontend');
const landingPage = fs.readFileSync(path.join(frontendRoot, 'index.html'), 'utf8');
const authScript = fs.readFileSync(path.join(frontendRoot, 'assets/js/auth.js'), 'utf8');
const sharedDashboardScript = fs.readFileSync(path.join(frontendRoot, 'assets/js/dashboard.js'), 'utf8');
const htmlFiles = ['index.html', 'auth.html', 'customer-dashboard.html', 'admin-dashboard.html']
  .map(file => fs.readFileSync(path.join(frontendRoot, file), 'utf8'));

describe('complete frontend integration audit', () => {
  test('public landing page contains no generated telemetry, fabricated metrics, or false payment claims', () => {
    expect(landingPage).not.toMatch(/Math\.random|setInterval|heroLiveLoad|heroLiveFreq/);
    expect(landingPage).not.toMatch(/54,210|99\.94%|18 min|38\.4|74%/);
    expect(landingPage).toContain('Grid telemetry is simulated');
    expect(landingPage).toContain('No payments are processed');
    expect(landingPage).toContain('Sign In to Your Portal');
    expect(landingPage).not.toContain('Sign In to Admin Portal');
  });

  test('unsupported contact submissions are not presented as delivered', () => {
    expect(landingPage).not.toContain('contactForm');
    expect(landingPage).not.toContain('contactSuccess');
    expect(landingPage).toContain('cannot send or store support messages');
  });

  test('role selection does not prefill sample account emails or passwords', () => {
    expect(authScript).not.toMatch(/customer@powergrid\.com|admin@powergrid\.com|officer@powergrid\.com/);
    expect(authScript).not.toMatch(/loginPassword\.value\s*=\s*(['"])[^'"]+\1/);
    expect(htmlFiles.join('\n')).not.toMatch(
      /<input\b(?=[^>]*\btype=["']password["'])(?=[^>]*\bvalue=["'][^"']+["'])[^>]*>/i
    );
  });

  test('legacy localStorage demo data and invoice helpers are not loaded or referenced', () => {
    expect(fs.existsSync(path.join(frontendRoot, 'assets/js/data.js'))).toBe(false);
    expect(htmlFiles.join('\n')).not.toContain('assets/js/data.js');
    expect(sharedDashboardScript).not.toMatch(/\b(pgGet|PG_KEYS|pgDownloadInvoice)\b/);
  });

  test('dashboard navigation controls expose keyboard and expanded-state behavior', () => {
    expect(htmlFiles.join('\n')).toContain('aria-controls="pgSidebar"');
    expect(htmlFiles.join('\n')).toContain('aria-expanded="false"');
    expect(sharedDashboardScript).toContain("event.key === 'Escape'");
    expect(sharedDashboardScript).toContain("toggleBtn.setAttribute('aria-expanded'");
  });
});
