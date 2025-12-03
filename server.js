require("dotenv").config();
const express = require("express");
const axios = require("axios");
const multer = require("multer");
const cors = require("cors");
const fs = require("fs");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

const upload = multer({ dest: "uploads/" });

const API_KEY = process.env.PICWISH_API_KEY;

// --- POLLING HELPER ---
const pollTask = async (taskId) => {
  while (true) {
    const res = await axios.get(
      `https://techhk.aoscdn.com/api/tasks/visual/scale/${taskId}`,
      {
        headers: { "X-API-KEY": API_KEY },
      }
    );

    const data = res.data.data;
    if (!data) throw new Error("No data returned");

    if (data.state < 0) throw new Error("Task failed");

    if (data.progress >= 100) return data;

    await new Promise((r) => setTimeout(r, 1000));
  }
};

// --- MAIN ENDPOINT ---
app.post("/enhance-image", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No image uploaded" });
    }

    const imagePath = req.file.path;

    // Convert to base64
    const base64 = fs.readFileSync(imagePath, "base64");

    console.log("Creating PicWish task...");

    // Step 1: Create task
    const createRes = await axios.post(
      "https://techhk.aoscdn.com/api/tasks/visual/scale",
      {
        image_base64: `data:image/jpeg;base64,${base64}`,
      },
      {
        headers: {
          "Content-Type": "application/json",
          "X-API-KEY": API_KEY,
        },
      }
    );

    const taskId = createRes.data.data.task_id;
    console.log("Task created:", taskId);

    // Step 2: Poll for result
    console.log("Polling PicWish...");
    const resultData = await pollTask(taskId);

    // Final result
    const finalUrl = resultData.result;

    fs.unlinkSync(imagePath); // delete temp file

    return res.json({
      success: true,
      enhanced_url: finalUrl,
    });
  } catch (err) {
    console.log("Backend error:", err.message);
    return res.status(500).json({
      error: "Enhancement failed",
      details: err.message,
    });
  }
});

app.listen(5000, () => console.log("Server running on 5000"));
