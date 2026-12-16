const fs = require('fs');
let code = fs.readFileSync('src/views/CommunityView.tsx', 'utf8');

const searchStr = `                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">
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
      )}

      {/* REPORT CONTENT MODAL */}`;

const replaceStr = `                    )}
                  </div>
                </div>
              </div>
            </form>
          </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* REPORT CONTENT MODAL */}`;

if (code.includes(searchStr)) {
  fs.writeFileSync('src/views/CommunityView.tsx', code.replace(searchStr, replaceStr));
  console.log("Success exact");
} else {
  // Let's try regex for the bottom part
  const regex = /<div className="flex items-center justify-end gap-3 pt-3 border-t border-zinc-800">[\s\S]*?<\/button>\s*<\/div>\s*<\/form>\s*<\/div>\s*<\/div>\s*}\)\s*}\s*{\/\* REPORT CONTENT MODAL \*\//m;
  const match = code.match(regex);
  if (match) {
    fs.writeFileSync('src/views/CommunityView.tsx', code.replace(regex, `</form>\n          </div>\n          </motion.div>\n        </motion.div>\n      )}\n      </AnimatePresence>\n\n      {/* REPORT CONTENT MODAL */`));
    console.log("Success regex");
  } else {
    console.log("Failed to find");
  }
}
