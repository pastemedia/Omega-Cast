using Microsoft.Web.WebView2.WinForms;

sealed partial class Studio
{
    readonly Dictionary<string, Form> toolPanels = new();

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
            core.NewWindowRequested += (_, e) => e.Handled = true;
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
        if (panel.WindowState == FormWindowState.Minimized) return;
        if (new[] { audience, second, stage }.Any(port =>
            Target(port) is Screen display && display.Bounds.IntersectsWith(panel.Bounds)))
            panel.WindowState = FormWindowState.Minimized;
    }

    void CloseStudioPanels()
    {
        foreach (var panel in toolPanels.Values.ToArray()) panel.Close();
    }
}
