const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const toReplace = `              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
                <button
                  type="button"
                  onClick={() => setIsCreatingCommunity(false)}
                  className="px-4 py-2 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-300 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingComm}
                  className="px-5 py-2 rounded-xl bg-accent-primary hover:bg-accent-primary text-zinc-950 font-bold"
                >
                  {creatingComm ? 'Creating Guild...' : 'Create Production Guild'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}`;

const replacement = `            </form>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>`;

if (code.includes(toReplace)) {
  fs.writeFileSync('src/views/CommunityView.tsx', code.replace(toReplace, replacement));
  console.log("Success");
} else {
  console.log("Could not find string");
}
