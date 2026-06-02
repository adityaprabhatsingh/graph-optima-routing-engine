import uvicorn

if __name__ == "__main__":
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)
### 1. Activate the environment
#source .venv/bin/activate

# 2. Start the server (now 'python' points to the activated .venv!)
#python run.py