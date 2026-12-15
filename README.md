# Stream MultiView

Stream MultiView plays up to 12 YouTube live streams at the same time.
Use it to monitor multiple gaming, music, or news streams in one view.

## 📸 Screenshots

Click images to view full size in a new tab.

<a href="https://github.com/user-attachments/assets/161dd803-d5ed-47c5-98de-bab01285f4b2" target="_blank">
  <img src="https://github.com/user-attachments/assets/161dd803-d5ed-47c5-98de-bab01285f4b2" alt="Main Setup Page" width="600">
</a>

*Main setup page — select streams and paste YouTube URLs*

<a href="https://github.com/user-attachments/assets/8037af75-a60a-4ef5-99c4-61d60593950f" target="_blank">
  <img src="https://github.com/user-attachments/assets/8037af75-a60a-4ef5-99c4-61d60593950f" alt="Multi-Stream Viewer" width="600">
</a>

*Multi-stream viewer — watch up to 12 streams with draggable resize*

<a href="https://github.com/user-attachments/assets/9d163576-cff1-4da0-a065-8e2a68ada0a7" target="_blank">
  <img src="https://github.com/user-attachments/assets/9d163576-cff1-4da0-a065-8e2a68ada0a7" alt="Multi-Stream Viewer Stage Mode" width="600">
</a>

*Stage layout — move any stream to stage for larger view*

## Setup

Install [Bun](https://bun.sh) before you start.

```bash
bun install
bun dev
```

Open <http://localhost:3000>.

## Use the App

1. Select a stream count from 1 to 12.
2. Paste YouTube URLs into the fields.
   The app accepts `youtube.com/live/...`, `youtube.com/watch?v=...`, and `youtu.be/...` links.
3. Click **Start Watching Streams** to open the viewer.
4. Open the **Layout** menu and select **Grid (Equal)** or **Stage + Grid**.
   Grid gives each stream an equal panel.
   Stage shows one large stream on top and the other streams in a grid below.
5. In Stage layout, click **→ Stage** on a stream to show it on the stage.
6. Drag the grid dividers to resize panels with a mouse, pen, or touch.
   Press Tab to focus a divider, then use the arrow keys to resize it.
7. Click **Reset Layout** to restore default panel sizes for the current layout.
8. Click **Refresh** to reload all streams without a layout reset.
9. Click **Edit** to change streams.
   Click **Clear** to remove all streams.

## Share a Layout

Click **Share** to open the share menu.
Click the copy button to copy the link.
The link contains the streams, panel sizes, layout mode, and stage selection.
Anyone who opens the link sees the same streams and layout.

## Commands

| Command | Description |
|---------|-------------|
| `bun install` | Install dependencies |
| `bun dev` | Start the development server |
| `bun run build` | Build for production |
| `bun start` | Start the production server |

## Container

Build the image from the existing lockfile:

```bash
docker build -t stream-multiview .
```

Run the container:

```bash
docker run --rm -p 127.0.0.1:3000:3000 stream-multiview
```

Open <http://localhost:3000>.

For production exposure, use the deployment platform or a reverse proxy.

## License

MIT — See [LICENSE](./LICENSE) for details.
