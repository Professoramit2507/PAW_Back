const express = require("express");
const cors = require("cors");
require("dotenv").config();
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const app = express();
const port = process.env.PORT || 3000;

//middleware
app.use(cors());

app.use(express.json());
//jbFYsNlasetlygG9 pawMartUser
// const uri =
//   "mongodb+srv://pawMartUser:jbFYsNlasetlygG9@cluster0.6qi4vu5.mongodb.net/?appName=Cluster0";

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.6qi4vu5.mongodb.net/?appName=Cluster0`;

const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

app.get("/", (req, res) => {
  res.send("PawMart server is running");
});

async function run() {
  try {
    // await client.connect();

    const db = client.db("pawMart_db");
    const listingsCollection = db.collection("listing");
    const bidsCollection = db.collection("bids");
    const usersCollection = db.collection("user");

    //users
    app.post("/user", async (req, res) => {
      const newUser = req.body;
      const email = req.user.email;
      const query = { email: email };
      const existUser = await usersCollection.insertOne(query);
      if (existUser) {
        res.send({ message: "User exist" });
      } else {
        const result = await usersCollection.insertOne(newUser);
        res.send(result);
      }
    });

    //bids
    app.post("/bids", async (req, res) => {
      const newBid = req.body;
      const result = await bidsCollection.insertOne(newBid);
      res.send(result);
    });

    //bids email
    app.get("/pets/bids/:productId", async (req, res) => {
      const productId = req.params.productId;
      const query = { Pets_id: productId };
      const cursor = listingsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    });

    //find by email
    app.get("/bids", async (req, res) => {
      const email = req.query.email;
      let query = {};

      if (email) {
        query = { Buyer_email: email };
      }

      const cursor = bidsCollection.find(query);
      const result = await cursor.toArray();
      res.send(result);
    });

    // get route
    app.get("/pets", async (req, res) => {
      const result = await listingsCollection.find().toArray();
      res.send(result);
    });

    //post route
    app.post("/pets", async (req, res) => {
      const newPet = req.body;
      const result = await listingsCollection.insertOne(newPet);
      res.send(result);
    });

    //latest pets route
    app.get("/latest_pet", async (req, res) => {
      const cursor = listingsCollection.find().limit(6);
      const result = await cursor.toArray();
      res.send(result);
    });

    //listing
    app.post("/listings", async (req, res) => {
      try {
        const data = req.body;
        const result = await listingsCollection.insertOne(data);
        res.send({ success: true, insertedId: result.insertedId });
      } catch (err) {
        console.error(err);
        res.status(500).send({ success: false, message: "Database error" });
      }
    });

    app.get("/pets/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const query = { _id: new ObjectId(id) };
        const result = await listingsCollection.findOne(query);

        if (!result) {
          return res.status(404).json({ message: "Pet not found" });
        }

        res.json(result);
      } catch (err) {
        console.error(err);
        res.status(500).json({ message: "Invalid ID format" });
      }
    });

    app.get("/dashboard/summary", async (req, res) => {
      try {
        const totalPets = await listingsCollection.countDocuments();
        const orders = await bidsCollection.countDocuments();
        const products = await listingsCollection.countDocuments(); // assuming listings include products
        const users = await usersCollection.countDocuments();

        res.send({ totalPets, orders, products, users });
      } catch (err) {
        console.error(err);
        res.status(500).send({ message: "Failed to fetch summary" });
      }
    });

    app.get("/dashboard/monthly", async (req, res) => {
      try {
        const now = new Date();
        const startOfYear = new Date(now.getFullYear(), 0, 1);

        const petsPipeline = [
          { $match: { createdAt: { $gte: startOfYear } } },
          {
            $group: {
              _id: { $month: "$createdAt" },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ];
        const petsData = await listingsCollection
          .aggregate(petsPipeline)
          .toArray();

        const ordersPipeline = [
          { $match: { createdAt: { $gte: startOfYear } } },
          {
            $group: {
              _id: { $month: "$createdAt" },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ];
        const ordersData = await bidsCollection
          .aggregate(ordersPipeline)
          .toArray();

        const monthly = Array.from({ length: 12 }, (_, i) => {
          const month = i + 1;
          return {
            month: new Date(0, i).toLocaleString("default", { month: "short" }),
            pets: petsData.find((d) => d._id === month)?.count || 0,
            orders: ordersData.find((d) => d._id === month)?.count || 0,
            products: petsData.find((d) => d._id === month)?.count || 0,
          };
        });

        res.send(monthly);
      } catch (err) {
        console.error(err);
        res.status(500).send({ message: "Failed to fetch monthly data" });
      }
    });

    app.get("/dashboard/status", async (req, res) => {
      try {
        const pipeline = [
          {
            $group: {
              _id: "$status",
              value: { $sum: 1 },
            },
          },
        ];
        const statusData = await bidsCollection.aggregate(pipeline).toArray();

        const result = statusData.map((item) => ({
          name: item._id,
          value: item.value,
        }));

        res.send(result);
      } catch (err) {
        console.error(err);
        res.status(500).send({ message: "Failed to fetch order status" });
      }
    });

    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
  }
}
run().catch(console.dir);

app.listen(port, () => {
  console.log(`PawMart server is running on port : ${port}`);
});
