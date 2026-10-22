from fastapi import FastAPI, WebSocket
from fastapi.responses import Response, FileResponse
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from starlette.websockets import WebSocketDisconnect
from groq import AsyncGroq
import edge_tts
import asyncio
import json
import re
import io
from gtts import gTTS

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==========================================
# 📂 FRONTEND FILES SERVING (Ye naya add kiya hai)
# ==========================================
app.mount("/static", StaticFiles(directory="static"), name="static")

@app.get("/")
async def serve_frontend():
    return FileResponse("static/index.html")

# ==========================================
# 🔑 DUAL-ENGINE GROQ CLIENT SETUP
# ==========================================
logic_client = AsyncGroq(api_key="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")
visual_client = AsyncGroq(api_key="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")

# Groq ka official active model ID
MODEL_NAME = "openai/gpt-oss-120b"
# ==========================================

def clean_for_speech(text: str) -> str:
    if not text:
        return "Executing next step."
    t = text
    t = re.sub(r'\barr\[(\w+)\]', r'array at index \1', t)
    t = re.sub(r'\bnums\[(\w+)\]', r'array at index \1', t)
    t = re.sub(r'\[(\d+)\]', r' at index \1', t)
    t = t.replace(">=", " is greater than or equal to ")
    t = t.replace("<=", " is less than or equal to ")
    t = t.replace("==", " is equal to ")
    t = t.replace("!=", " is not equal to ")
    t = t.replace(">", " is greater than ")
    t = t.replace("<", " is less than ")
    t = t.replace("++", " incremented by one ")
    t = t.replace("--", " decremented by one ")
    t = re.sub(r'\bdelPos\b', 'delete index', t, flags=re.IGNORECASE)
    t = re.sub(r'\bpos\b', 'position index', t, flags=re.IGNORECASE)
    t = re.sub(r'\barr\b', 'array', t, flags=re.IGNORECASE)
    t = t.replace("(", " ").replace(")", " ").replace(";", "")
    t = re.sub(r'\s+', ' ', t).strip()
    return t


@app.get("/audio")
async def get_audio(text: str = ""):
    spoken_text = clean_for_speech(text)
    if not spoken_text.strip():
        spoken_text = "Executing next step."

    VOICE = "en-IN-NeerjaNeural"

    for attempt in range(2):
        try:
            communicate = edge_tts.Communicate(spoken_text, VOICE)
            audio_data = b""
            async for chunk in communicate.stream():
                if chunk["type"] == "audio":
                    audio_data += chunk["data"]
            if audio_data:
                return Response(content=audio_data, media_type="audio/mpeg")
        except Exception as e:
            print(f"Edge-TTS Attempt {attempt+1} failed: {e}")
            await asyncio.sleep(0.5)

    try:
        print("Falling back to gTTS (Google Voice)...")
        tts = gTTS(text=spoken_text, lang='en', tld='co.in')
        fp = io.BytesIO()
        tts.write_to_fp(fp)
        fp.seek(0)
        return Response(content=fp.read(), media_type="audio/mpeg")
    except Exception as gtts_err:
        print(f"gTTS Error: {gtts_err}")
        return Response(status_code=500)


def extract_and_clean_json(raw_text):
    if not raw_text:
        return None
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned).strip()
    try:
        return json.loads(cleaned)
    except Exception:
        pass

    start_idx = cleaned.find("{")
    end_idx = cleaned.rfind("}")
    if start_idx != -1 and end_idx != -1 and end_idx > start_idx:
        sub = cleaned[start_idx:end_idx + 1]
        try:
            return json.loads(sub)
        except Exception:
            sub_fixed = re.sub(r",\s*([\]}])", r"\1", sub)
            try:
                return json.loads(sub_fixed)
            except Exception as e:
                print(f"JSON Regex Repair failed: {e}")
                return None


@app.websocket("/ws/tutor")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    print("🚀 Frontend connected (Dual-Engine Active)!")
    
    # =====================================================================
    # 🧠 MEMORY SETUP (System prompt loop ke bahar rakh diya)
    # =====================================================================
    logic_prompt = """
    You are Bandhu, an expert DSA tutor teaching an Indian engineering student.
    You must return pure JSON only matching the schema exactly.
    Provide code explanations in clear, engaging, conversational Indian English.

    CRITICAL CODE INSTRUCTIONS:
    1. Respect user query: Generate code strictly matching the requested DSA operation.
    2. NEVER use scanf, cin, or interactive inputs. Pre-initialize clean sample data.
    3. MANDATORY STEP 1: Your very first step MUST highlight the initial variable and array declarations (e.g., capacity, size, pos, value). NEVER skip straight to the loop. 

    CRITICAL LOOP EXECUTION RULES:
    Every loop MUST be broken down into discrete micro-steps:
    1. LOOP INITIALIZATION (focus_fragment: "init"): Explain variable init.
    2. FOR EACH ITERATION:
       - CONDITION CHECK (focus_fragment: "cond"): Evaluate boolean condition with actual values (e.g. "Checking condition i >= pos (4 >= 0), which is true").
       - LOOP BODY (focus_fragment: "body"): Shift/modify element operation.
       - VARIABLE UPDATE (focus_fragment: "inc"): Update loop variable. If decremented, say "Update: i decremented to 3", DO NOT say increment.
    3. ITERATION BUDGETING: If loop exceeds 3 iterations, trace first 3 fully, then jump to final exit.
    4. Conclude with final insertion/deletion/result step.

    JSON SCHEMA:
    {
      "topic": "Topic Name",
      "code_lines": [
        {"line": 1, "text": "int capacity = 10;"},
        {"line": 2, "text": "int size = 5;"},
        {"line": 3, "text": "int arr[10] = {10, 20, 30, 40, 50};"},
        {"line": 4, "text": "for(int i = size - 1; i >= pos; i--) {"}
      ],
      "execution_steps": [
        {
          "step": 1,
          "active_lines": [1, 2, 3],
          "focus_fragment": "body",
          "explanation": "First, before doing any operations, we initialize our array with a capacity of 10 and 5 active elements. We also set our target variables."
        },
        {
          "step": 2,
          "active_lines": [4],
          "focus_fragment": "init",
          "explanation": "Now we start the loop, initializing i to size minus 1, which is 4."
        }
      ]
    }
    """
    
    # Har naye user connection ke liye ek fresh history list banegi
    session_history = [
        {"role": "system", "content": logic_prompt}
    ]

    try:
        while True:
            user_query = await websocket.receive_text()
            print(f"Student asked: {user_query}")
            
            # User ke naye sawal ko session history me append karo
            session_history.append({"role": "user", "content": f"User query: {user_query}. Return pure JSON."})
            
            try:
                print("⏳ Engine 1: Decomposing Code & Loop Micro-Steps...")
                
                # Engine 1 ko poori history bheji jayegi (Pichla code yaad rakhne ke liye)
                logic_completion = await logic_client.chat.completions.create(
                    messages=session_history,
                    model=MODEL_NAME, 
                    temperature=0.1,
                    max_tokens=3200,
                    response_format={"type": "json_object"}
                )
                logic_raw = logic_completion.choices[0].message.content.strip()
                logic_json = extract_and_clean_json(logic_raw)
                
                if not logic_json or "execution_steps" not in logic_json:
                    raise ValueError("Engine 1 failed to generate valid JSON.")

                # AI ke logic response ko history me save kar lo future follow-ups ke liye
                session_history.append({"role": "assistant", "content": logic_raw})

                print("🎨 Engine 2: Compiling Detailed Memory Graph & Loop Tracker...")
                # Engine 2 (Visualizer) hamesha stateless hota hai, isko sirf logic JSON chahiye
                visual_prompt = """
                You are a deterministic Memory State Compiler for DSA Visualizers. You must return valid JSON only.
                Take the input execution steps and enrich every step with 'visual_state' and 'loop_tracker'.

                CRITICAL DATA STRUCTURE RULES:
                - For Arrays: Output 'array', 'size', 'capacity', 'active_indices', and 'pointers'.
                - For Linked Lists: Output 'nodes' and 'links'.
                - For Trees: DO NOT output an 'array'. You MUST output a 'root' object representing the tree hierarchy. 
                  Tree Example: "root": { "val": 50, "left": { "val": 25 }, "right": null }
                  Use a "highlight" array to list the values of nodes currently being checked (e.g., "highlight": [25]).

                LOOP TRACKER RULES:
                - focus_fragment == 'init': 
                  "loop_tracker": {"current_iteration": 1, "phase": "INIT", "variable_name": "i", "prev_val": 4, "updated_val": 4, "condition_text": "Loop initialized", "condition_result": true}
                - focus_fragment == 'cond': 
                  "loop_tracker": {"current_iteration": k, "phase": "CONDITION", "variable_name": "i", "prev_val": X, "updated_val": X, "condition_text": "i >= pos (4 >= 0)", "condition_result": true}
                  (When terminating loop, set condition_result: false).
                - focus_fragment == 'body': 
                  "loop_tracker": {"current_iteration": k, "phase": "BODY", "variable_name": "i", "prev_val": X, "updated_val": X, "condition_text": "Executing body", "condition_result": true}
                - focus_fragment == 'inc': 
                  "loop_tracker": {"current_iteration": k, "phase": "UPDATE", "variable_name": "i", "prev_val": X, "updated_val": Y, "condition_text": "Variable updated", "condition_result": true}
                - Outside loops, set loop_tracker: null.

                LOCAL VARS RULES:
                - Insertion: Keep local_vars: {"Element to Insert": X} during shifting until inserted.
                - Deletion: Keep local_vars: {"Delete Index": pos} during shifting.
                - Search: Keep local_vars: {"Target Element": target} during search.

                JSON SCHEMA:
                {
                  "topic": "Topic Name",
                  "code_lines": [{"line": 1, "text": "..."}],
                  "execution_steps": [
                    {
                      "step": 1,
                      "active_lines": [1],
                      "focus_fragment": "body",
                      "explanation": "...",
                      "visual_state": {
                        "capacity": 8,
                        "size": 5,
                        "array": [10, 20, 30, 40, 50],
                        "active_indices": [0],
                        "pointers": {"i": 0},
                        "local_vars": null
                      },
                      "loop_tracker": null
                    }
                  ]
                }
                """

                visual_completion = await visual_client.chat.completions.create(
                    messages=[
                        {"role": "system", "content": visual_prompt},
                        {"role": "user", "content": f"Enrich this JSON input with visual_state and loop_tracker:\n\n{json.dumps(logic_json, ensure_ascii=False)}"}
                    ],
                    model=MODEL_NAME, 
                    temperature=0.0, 
                    max_tokens=3500,
                    response_format={"type": "json_object"}
                )
                final_raw = visual_completion.choices[0].message.content.strip()
                final_data = extract_and_clean_json(final_raw)
                if not final_data or "execution_steps" not in final_data:
                    final_data = logic_json
                
                # =====================================================================
                # 🛡 DETERMINISTIC STATE INTERCEPTOR
                # =====================================================================
                if final_data and "execution_steps" in final_data:
                    code_lines = final_data.get("code_lines", [])
                    code_lines_map = {l.get("line"): l.get("text", "") for l in code_lines}
                    elem_to_insert = None
                    del_pos_val = None
                    target_val = None
                    for l_obj in code_lines:
                        l_text = l_obj.get("text", "")
                        m_elem = re.search(r'(?:element|val|value|num|item|data|key)\s*(?::=|=)\s*(\d+)', l_text, re.IGNORECASE)
                        if m_elem:
                            elem_to_insert = int(m_elem.group(1))

                        m_del = re.search(r'(?:delete_index|delPos|pos|delete_pos|position)\s*(?::=|=)\s*(\d+)', l_text, re.IGNORECASE)
                        if m_del:
                            del_pos_val = int(m_del.group(1))
                        m_target = re.search(r'(?:target_value|target|find_val)\s*(?::=|=)\s*(\d+)', l_text, re.IGNORECASE)
                        if m_target:
                            target_val = int(m_target.group(1))

                    if elem_to_insert is None:
                        m_query_elem = re.search(r'insert\s+(\d+)', user_query, re.IGNORECASE)
                        if m_query_elem:
                            elem_to_insert = int(m_query_elem.group(1))

                    placement_done = False
                    for step in final_data["execution_steps"]:
                        expl = step.get("explanation", "")
                        if re.search(r'\bIncrement:\s*.*--', expl, re.IGNORECASE) or ("--" in expl and "Increment" in expl):
                            step["explanation"] = re.sub(r'\bIncrement\b', 'Update', expl, flags=re.IGNORECASE)

                        v_state = step.get("visual_state")
                        if not v_state:
                            continue
                        act_lines = step.get("active_lines", [])
                        step_code = " ".join([code_lines_map.get(ln, "") for ln in act_lines])
                        
                        # 1. Insertion
                        if elem_to_insert is not None:
                            if re.search(r'arr(?:ay)?\[.*\]\s*=\s*(?:element|val|value|num|item|data|\d+)', step_code):
                                placement_done = True
                                v_state["local_vars"] = None
                            elif not placement_done and step.get("step", 1) > 1:
                                v_state["local_vars"] = {"Element to Insert": elem_to_insert}
                                if "array" in v_state and elem_to_insert in v_state["array"] and len(v_state["array"]) > v_state.get("size", 0):
                                    arr_copy = list(v_state["array"])
                                    arr_copy.remove(elem_to_insert)
                                    v_state["array"] = arr_copy
                        
                        # 2. Deletion
                        elif del_pos_val is not None:
                            if re.search(r'(?:size\s*--|size\s*=\s*size\s*-\s*1)', step_code):
                                v_state["local_vars"] = None
                                if "size" in v_state and "array" in v_state:
                                    if len(v_state["array"]) > v_state["size"]:
                                        v_state["array"] = v_state["array"][:v_state["size"]]
                            elif step.get("step", 1) > 1:
                                v_state["local_vars"] = {"Delete Index": del_pos_val}

                        # 3. Search
                        elif target_val is not None:
                            if step.get("step", 1) > 1:
                                v_state["local_vars"] = {"Target Element": target_val}

                print("✅ Dual-Engine Graph Payload Ready! Sending to Frontend...")
                try:
                    await websocket.send_text(json.dumps(final_data))
                except Exception as send_err:
                    print(f"⚠ Client already disconnected: {send_err}")
            except Exception as process_error:
                print(f"❌ Error during processing: {process_error}") 
                error_fallback = {
                    "topic": "Error",
                    "code_lines": [{"line": 1, "text": f"// Error details: {str(process_error)}" }],
                    "execution_steps": [{"step": 1, "active_lines": [1], "explanation": "Backend processing error. Please check terminal.", "visual_state": None}]
                }
                try:
                    await websocket.send_text(json.dumps(error_fallback))
                except Exception:
                    pass

    except WebSocketDisconnect:
        print("⚠ WebSocket Disconnected by client.")