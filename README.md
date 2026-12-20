# Volt | Internship e-commerce project

Volt is a small electronics shop built with HTML, CSS, JavaScript and Node.js 24. SQLite stores users, products and orders. The only direct npm dependency is jsonwebtoken.

## Run locally

Use Node.js 24.12 or later in the 24 series. From this folder run

    npm ci
    npm start

Open http://127.0.0.1:3000. Use npm.cmd on Windows if PowerShell blocks npm scripts. Stop the server with Ctrl+C. Run `npm test` for isolated API tests.

## Code guide

- public/index.html contains the page and one reusable popup.
- public/style.css sets the layout, colours and mobile styles.
- public/app.js shows products, saves the cart and submits forms.
- server.js handles login, database access, checkout and admin requests.
- test.js checks the store using a temporary database.

## Demo walkthrough

1. Search or filter the catalog. Choose Add to cart.
2. Open the bag, choose Checkout, then create an account with an email and at least eight password characters.
3. Enter sample delivery details and place a cash-on-delivery order. No payment is collected. View the order under My orders.
4. Sign out through the person icon. Sign in with **admin@volt.test** and **VoltDemo123!** for the local demo.
5. Open Manage orders to change the status. Use Manage products to add, edit or delete an item. Use an existing image path such as /assets/5.jpg or an HTTPS image URL.
6. Sign back in as the shopper to see the updated status.

The browser stores the cart on this device. Accounts and orders persist in store.db. Passwords are hashed with scrypt and a random salt. An HTTP-only cookie carries an eight-hour JWT. Without a configured JWT_SECRET a restart ends local sessions. The server checks permissions, validates prices and updates stock in the same transaction as order creation.

## Deployment files

Build with `docker build -t volt-store .`. Configure JWT_SECRET with a random secret of at least 32 characters and ADMIN_PASSWORD with at least 12 characters in the host's secret manager. The container requires both. With those environment variables exported, run

    docker run -d --name volt -p 127.0.0.1:3000:3000 -v volt-data:/data -e JWT_SECRET -e ADMIN_PASSWORD volt-store

Route HTTPS through your reverse proxy to port 3000. Production cookies require HTTPS. Run a single instance with a persistent writable volume at /data and back it up. The admin address stays admin@volt.test. The local demo database is excluded from the image.

This project demonstrates the shopping flow. Before public use, add login rate limits, password recovery, and real shipping and payment integrations as needed.

## Photos

Sample product photos from [Unsplash](https://unsplash.com/) are included locally. Product names and INR prices are fictional.

- [1.jpg](https://images.unsplash.com/photo-1505740420928-5e560c06d30e)
- [2.jpg](https://images.unsplash.com/photo-1546435770-a3e426bf472b)
- [3.jpg](https://images.unsplash.com/photo-1523275335684-37898b6baf30)
- [4.jpg](https://images.unsplash.com/photo-1602143407151-7111542de6e8)
- [5.jpg](https://images.unsplash.com/photo-1589003077984-894e133dabab)
- [6.jpg](https://images.unsplash.com/photo-1606220945770-b5b6c2c55bf1)
- [7.jpg](https://images.unsplash.com/photo-1546868871-7041f2a55e12)
- [8.jpg](https://images.unsplash.com/photo-1583394838336-acd977736f90)
- [9.jpg](https://images.unsplash.com/photo-1608043152269-423dbba4e7e1)
- [10.jpg](https://images.unsplash.com/photo-1484704849700-f032a568e944)
- [11.jpg](https://images.unsplash.com/photo-1545127398-14699f92334b)
- [12.jpg](https://images.unsplash.com/photo-1585386959984-a4155224a1ad)
# E-Commerce-Store-intern-
