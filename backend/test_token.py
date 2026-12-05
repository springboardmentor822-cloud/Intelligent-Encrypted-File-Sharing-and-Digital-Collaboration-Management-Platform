
import urllib.request
import urllib.error

token = input("Paste your access token: ").strip()

url = "http://127.0.0.1:8001/files/3/download"

request = urllib.request.Request(
    url,
    headers={"Authorization": "Bearer " + token}
)

try:
    with urllib.request.urlopen(request) as response:
        print("Status:", response.status)
        print("Content type:", response.headers.get("Content-Type"))

        with open("test_download", "wb") as file:
            file.write(response.read())

        print("Download successful. Check the project folder.")

except urllib.error.HTTPError as error:
    print("Status:", error.code)
    print("Response:", error.read().decode("utf-8", errors="replace"))
