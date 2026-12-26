using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

sealed partial class Studio
{
    readonly Dictionary<string, Form> toolPanels = new();
    bool movingPanel;

    // Owned tool windows share the studio profile, but never its native command handler.
    async Task OpenStudioPanel(string kind, string session)
    {
        if (kind is not ("mixer" or "scenes") || !Guid.TryParseExact(session, "D", out _)) return;
        if (toolPanels.TryGetValue(kind, out var existing))
        {
            existing.WindowState = FormWindowState.Normal;
            existing.Activate();
            return;
        }
        var browser = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = Color.FromArgb(15, 20, 30) };
        var panel = new Form {
            Text = "Omega Cast · " + (kind == "mixer" ? "Audio mixer" : "Scene cues"),
            MinimumSize = new Size(380, 360), Size = new Size(480, 540),
            StartPosition = FormStartPosition.CenterParent, Icon = Icon
        };
        panel.Controls.Add(browser);
        toolPanels.Add(kind, panel);
        panel.FormClosed += (_, _) => toolPanels.Remove(kind);
        panel.LocationChanged += (_, _) => KeepPanelOffOutputs(panel);
        panel.SizeChanged += (_, _) => KeepPanelOffOutputs(panel);
        try
        {
            panel.Show(this);
            await browser.EnsureCoreWebView2Async(view.CoreWebView2.Environment);
            if (panel.IsDisposed) return;
            var core = browser.CoreWebView2;
            Configure(core);
            core.Settings.IsWebMessageEnabled = false;
            core.Settings.IsPasswordAutosaveEnabled = false;
            core.Settings.IsGeneralAutofillEnabled = false;
            core.NewWindowRequested += (_, e) => e.Handled = true;
            core.ProcessFailed += (_, args) =>
            {
                if (panel.IsDisposed || args.ProcessFailedKind is not
                    (CoreWebView2ProcessFailedKind.RenderProcessExited or CoreWebView2ProcessFailedKind.BrowserProcessExited or CoreWebView2ProcessFailedKind.RenderProcessUnresponsive)) return;
                BeginInvoke(() => { if (!panel.IsDisposed) panel.Close(); });
            };
            var page = Origin + "panel.html?" + kind + "/" + session;
            core.NavigationStarting += (_, e) => e.Cancel |= e.Uri != page;
            core.Navigate(page);
        }
        catch (Exception)
        {
            if (panel.IsDisposed) return;
            panel.Close();
            MessageBox.Show(this, "Could not open the detached panel.", "Omega Cast");
        }
    }

    void KeepPanelOffOutputs(Form panel)
    {
        if (movingPanel || panel.IsDisposed || panel.WindowState == FormWindowState.Minimized) return;
        var inner = Rectangle.Inflate(panel.Bounds, -8, -8);
        if (inner.Width <= 0 || inner.Height <= 0) inner = panel.Bounds;
        var hitsOutput = new[] { audience, second, stage }.Any(port =>
            Target(port) is Screen display && display.Bounds.IntersectsWith(inner));
        if (!hitsOutput) return;
        movingPanel = true;
        try
        {
            var area = Screen.FromControl(this).WorkingArea;
            int w = Math.Min(panel.Width, area.Width);
            int h = Math.Min(panel.Height, area.Height);
            int x = area.Left + Math.Max(0, (area.Width - w) / 2);
            int y = area.Top + Math.Max(0, (area.Height - h) / 2);
            panel.Bounds = new Rectangle(x, y, w, h);
        }
        finally { movingPanel = false; }
    }

    void CloseStudioPanels()
    {
        foreach (var panel in toolPanels.Values.ToArray()) panel.Close();
    }
}
